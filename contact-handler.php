<?php
declare(strict_types=1);

/**
 * PB4 Operations — contact form handler.
 *
 * Receives the fields of the website inquiry form (name, email,
 * purpose, message, and the position of interest when the purpose is
 * joining PB4) plus an optional subject of interest recorded by the
 * page, validates every one of them again on the server, and hands the
 * result to the site's mailbox.
 *
 * Contract with the front end (js/script.js):
 *   - POST only; anything else answers 405.
 *   - Answers JSON when the client asks for it: {"ok":true} or
 *     {"ok":false,...}; a plain HTML page otherwise, so a submission
 *     made without JavaScript still lands somewhere readable.
 *   - A field-level rejection answers 422 with "field" and "message",
 *     so the form can point at the field the visitor must correct.
 *   - A submission refused by the rate limiter answers 429.
 *   - "ok":true means the inquiry was accepted and handed to the mail
 *     transport. It is NOT a guarantee of delivery to the inbox.
 */

/* Nothing about the server reaches the visitor. Errors are recorded in
   the host's log, where they belong, and never rendered into a page. */
ini_set('display_errors', '0');
ini_set('html_errors', '0');
error_reporting(E_ALL);

/* The confirmed destination for website inquiries. */
const MAIL_TO = 'info@pb4operations.com';

/* The envelope and header sender. A mailbox on the site's own domain,
   so the message is sent by the site and not on the visitor's behalf;
   the visitor's address travels in Reply-To only. This address must
   exist, or be accepted by the host's relay, before the form can
   deliver — see the hosting checklist. */
const MAIL_FROM = 'website@pb4operations.com';
const MAIL_FROM_NAME = 'PB4 Operations Website';

/**
 * What the visitor is looking to do. The keys are the stable identifiers
 * the form posts — they mirror the <option> values in index.html — and
 * the labels are what goes into the e-mail. Nothing outside this list is
 * accepted, whatever the browser sent.
 */
const ALLOWED_PURPOSES = [
    'join' => 'Join PB4',
    'project' => 'Execute a Project',
    'partnership' => 'Discuss a Partnership',
];

/**
 * The position a candidate is interested in. Asked for, and required,
 * only when the purpose is 'join'; for every other purpose the field is
 * neither shown by the page nor read here, so a value arriving with an
 * inquiry that is not about joining PB4 is discarded rather than
 * reported — it is not something the visitor can correct.
 */
const ALLOWED_POSITIONS = [
    'field_technician' => 'Field Technician',
    'operations_supervisor' => 'Operations Supervisor',
    'project_manager' => 'Project Manager',
    'designer' => 'Designer',
    'other' => 'Other',
];

/** The purpose that brings the position question with it. */
const PURPOSE_JOIN = 'join';

/**
 * Which CTA brought the visitor to the form. Optional, set by
 * js/script.js in a hidden field, and never typed by anyone — which is
 * exactly why it is checked here against its own list rather than
 * trusted. An unknown or missing value means no interest was recorded;
 * that is nothing the visitor can correct, so it is dropped silently
 * instead of failing the submission.
 */
const ALLOWED_INTERESTS = [
    'solar_installation' => 'Solar System Installation',
    'solar_maintenance' => 'Solar System Maintenance',
    'energy_storage' => 'Energy Storage System Installation',
    'electrical' => 'Electrical',
    'construction' => 'Construction',
    'partner_programs' => 'Partner Programs',
];

/** The only field names this endpoint reads. Anything else is ignored. */
const ALLOWED_FIELDS = ['name', 'email', 'purpose', 'position', 'message', 'interest', 'company'];

const LIMITS = [
    'name' => 80,
    'email' => 254,
    'message' => 2000,
];

/* A valid inquiry is a few kilobytes. Anything far beyond the sum of the
   field limits is not a visitor filling in a form. */
const MAX_REQUEST_BYTES = 16384;

/* More fields than the form has means the request was not built by it. */
const MAX_POST_FIELDS = 12;

/* Rate limiting: how many accepted submissions one address may make
   inside the window, and how long the window lasts. Deliberately
   generous for a person who mistypes an address and sends again. */
const RATE_LIMIT_MAX = 4;
const RATE_LIMIT_WINDOW = 600;

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('Cache-Control: no-store');

/**
 * The form is submitted by fetch() with an explicit Accept header. A
 * browser posting the form without JavaScript asks for HTML, and gets
 * a plain page instead of a wall of JSON.
 */
$wantsJson = strpos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;

/** Answers and stops. Never leaks a server detail to the visitor. */
function respond(int $status, array $payload): void
{
    global $wantsJson;

    http_response_code($status);

    if ($wantsJson) {
        header('Content-Type: application/json; charset=UTF-8');
        echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        exit;
    }

    $ok = ($payload['ok'] ?? false) === true;
    $text = $ok
        ? 'Thank you — your inquiry has been received. We will reply to the email address you gave us, usually within one business day.'
        : (string) ($payload['message'] ?? 'We could not send your inquiry just now. Please try again, or call us at 713-255-2361.');

    /* Everything printed here is either a fixed string or escaped. */
    header('Content-Type: text/html; charset=UTF-8');
    echo '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">'
        . '<meta name="viewport" content="width=device-width, initial-scale=1.0">'
        . '<meta name="robots" content="noindex">'
        . '<title>' . ($ok ? 'Inquiry received' : 'Inquiry not sent') . ' | PB4 Operations</title>'
        . '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;padding:32px;'
        . 'background:#12151B;color:#F5F1E8;font:400 16px/1.6 system-ui,sans-serif}'
        . 'main{max-width:46ch}h1{font-weight:300;font-size:28px;margin:0 0 14px}'
        . 'p{margin:0 0 22px;color:rgba(245,241,232,.82)}'
        . 'a{color:#E8A33D}</style></head><body><main><h1>'
        . ($ok ? 'Inquiry received' : 'Inquiry not sent')
        . '</h1><p>' . htmlspecialchars($text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') . '</p>'
        . '<p><a href="index.html#contact">Back to PB4 Operations</a></p></main></body></html>';
    exit;
}

function fail_field(string $field, string $message): void
{
    respond(422, ['ok' => false, 'field' => $field, 'message' => $message]);
}

function fail_generic(int $status, string $message): void
{
    respond($status, ['ok' => false, 'message' => $message]);
}

/**
 * Collapses newlines and control characters. Anything that reaches an
 * e-mail header goes through this first: a CR or LF in a header value
 * is how header injection starts.
 */
function single_line(string $value): string
{
    /* Invalid UTF-8 defeats a /u pattern, which then returns null. The
       byte-wise pattern is the fallback, so malformed input is cleaned
       rather than passed through untouched. */
    $clean = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $value)
        ?? preg_replace('/[\x00-\x1F\x7F]+/', ' ', $value)
        ?? '';

    $collapsed = preg_replace('/\s{2,}/u', ' ', $clean)
        ?? preg_replace('/\s{2,}/', ' ', $clean)
        ?? $clean;

    return trim($collapsed);
}

/** Keeps the body readable: real line breaks stay, control bytes do not. */
function multi_line(string $value): string
{
    $value = str_replace(["\r\n", "\r"], "\n", $value);
    $stripped = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/u', '', $value)
        ?? preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/', '', $value)
        ?? '';

    return trim($stripped);
}

/**
 * True when the string is well-formed UTF-8.
 *
 * The page is UTF-8 and the e-mail declares the same charset, so input
 * that is not valid UTF-8 would be carried into a message that lies
 * about its own encoding. It is rejected as a field error instead: a
 * visitor whose browser really did send broken bytes is told which
 * field to retype, and a crafted payload gets no further.
 */
function is_valid_utf8(string $value): bool
{
    if (function_exists('mb_check_encoding')) {
        return mb_check_encoding($value, 'UTF-8');
    }

    /* preg_match with /u fails on malformed UTF-8, which is the test. */
    return preg_match('//u', $value) === 1;
}

/** mbstring is not guaranteed on shared hosting; fall back to strlen. */
function text_length(string $value): int
{
    return function_exists('mb_strlen') ? mb_strlen($value) : strlen($value);
}

function posted(string $key): string
{
    $raw = $_POST[$key] ?? '';

    return is_string($raw) ? $raw : '';
}

/**
 * True when the composed message should be written to a local file
 * instead of being sent.
 *
 * Two conditions must hold, and neither is reachable from a request.
 * The SAPI must be PHP's own development server, which cPanel and
 * Apache never are, and PB4_MAIL_SINK must be set in the real process
 * environment, which no HTTP header or form field can populate — a
 * header arrives as HTTP_*, never under this name. On the host this
 * function is false before it reads anything.
 */
function mail_sink_path(): ?string
{
    /* 1. PHP's own development server. cPanel serves this site through
          Apache or LiteSpeed, which report a different SAPI, so on the
          host this test fails before anything else is read. */
    if (PHP_SAPI !== 'cli-server') {
        return null;
    }

    /* 2. The request came from this machine. */
    if (!in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)) {
        return null;
    }

    /* 3. The variable is set in the real process environment, which no
          HTTP header or form field can reach — a header arrives as
          HTTP_*, never under this name. */
    $sink = getenv('PB4_MAIL_SINK');

    return (is_string($sink) && $sink !== '') ? $sink : null;
}

/**
 * Where the rate limiter keeps its counters: a directory inside the
 * system temporary directory, which is outside the document root on
 * every host this site will run on, so the files are never served.
 */
function rate_limit_dir(): string
{
    return sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pb4-contact-rate';
}

/**
 * Removes counters whose window has long passed. Runs on roughly one
 * request in twenty, which keeps the directory bounded without adding a
 * sweep to every submission.
 */
function rate_limit_sweep(string $dir): void
{
    if (random_int(1, 20) !== 1) {
        return;
    }

    $entries = @scandir($dir);

    if ($entries === false) {
        return;
    }

    $cutoff = time() - (RATE_LIMIT_WINDOW * 4);

    foreach ($entries as $entry) {
        if ($entry === '.' || $entry === '..') {
            continue;
        }

        $path = $dir . DIRECTORY_SEPARATOR . $entry;
        $mtime = @filemtime($path);

        if ($mtime !== false && $mtime < $cutoff) {
            @unlink($path);
        }
    }
}

/**
 * Counts recent submissions from this address and says whether another
 * one is allowed.
 *
 * The address itself is never stored: the file is named after a hash of
 * it, and holds nothing but the timestamps still inside the window, so
 * a counter that falls out of use carries no identifier and no message.
 * The file is opened once and both read and rewritten under an
 * exclusive lock, so two requests arriving together cannot each see the
 * other's slot as free.
 *
 * Where the directory cannot be created or locked — a host with an
 * unwritable temporary directory — this returns true. A contact form
 * that stops accepting inquiries is a worse failure than one whose
 * rate limit is not enforced, and the honeypot still applies.
 */
function rate_limit_allows(string $ip): bool
{
    if ($ip === '') {
        return true;
    }

    $dir = rate_limit_dir();

    if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) {
        error_log('PB4 contact form: rate limit directory unavailable.');

        return true;
    }

    rate_limit_sweep($dir);

    $path = $dir . DIRECTORY_SEPARATOR . hash('sha256', 'pb4-contact|' . $ip) . '.txt';
    $handle = @fopen($path, 'c+');

    if ($handle === false) {
        error_log('PB4 contact form: rate limit counter unavailable.');

        return true;
    }

    if (!flock($handle, LOCK_EX)) {
        fclose($handle);

        return true;
    }

    $now = time();
    $cutoff = $now - RATE_LIMIT_WINDOW;
    $recent = [];

    $contents = stream_get_contents($handle);

    if (is_string($contents) && $contents !== '') {
        foreach (explode("\n", $contents) as $line) {
            $stamp = (int) trim($line);

            if ($stamp > $cutoff && $stamp <= $now) {
                $recent[] = $stamp;
            }
        }
    }

    $allowed = count($recent) < RATE_LIMIT_MAX;

    if ($allowed) {
        $recent[] = $now;
    }

    /* Only the surviving timestamps are written back, so the file never
       grows and never holds anything older than the window. */
    $recent = array_slice($recent, -RATE_LIMIT_MAX);
    ftruncate($handle, 0);
    rewind($handle);
    fwrite($handle, implode("\n", $recent));
    fflush($handle);
    flock($handle, LOCK_UN);
    fclose($handle);

    return $allowed;
}

/** The address the request came from, as the host reports it. */
function client_ip(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';

    return is_string($ip) ? $ip : '';
}

/* --- Method ------------------------------------------------------- */
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    fail_generic(405, 'This endpoint only accepts form submissions.');
}

/* --- Request shape ------------------------------------------------
   A form post is small and arrives as form data. A request that is
   neither is rejected before any field is read. */
$length = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);

if ($length > MAX_REQUEST_BYTES) {
    fail_generic(413, 'That message is larger than this form accepts.');
}

$contentType = strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? ''));

if ($contentType !== ''
    && strpos($contentType, 'application/x-www-form-urlencoded') === false
    && strpos($contentType, 'multipart/form-data') === false) {
    fail_generic(415, 'This endpoint only accepts form submissions.');
}

/* An empty $_POST on a POST request means the body was malformed, or
   larger than the host's own post_max_size, which silently discards it. */
if ($_POST === []) {
    fail_generic(400, 'We could not read that submission. Please try again.');
}

if (count($_POST) > MAX_POST_FIELDS) {
    fail_generic(400, 'We could not read that submission. Please try again.');
}

/* Anything outside the allowlist is dropped here rather than being
   carried along and reasoned about further down. */
foreach (array_keys($_POST) as $key) {
    if (!in_array($key, ALLOWED_FIELDS, true)) {
        unset($_POST[$key]);
    }
}

/* --- Honeypot -----------------------------------------------------
   Real visitors never see or fill #company (moved off-screen in CSS).
   A filled one is dropped silently: the bot is told nothing useful. */
if (single_line(posted('company')) !== '') {
    respond(200, ['ok' => true]);
}

/* --- Rate limit ---------------------------------------------------
   Checked after the honeypot, so a bot's own submissions do not spend
   the window a real visitor on the same address might need. This blunts
   repeated automated posting; it is not a guarantee against spam. */
if (!rate_limit_allows(client_ip())) {
    header('Retry-After: ' . RATE_LIMIT_WINDOW);
    fail_generic(429, 'We have already received several inquiries from your connection. Please try again in a few minutes, or call us at 713-255-2361.');
}

/* --- Fields -------------------------------------------------------
   Every field is validated here independently of the browser. The
   front end's rules are a courtesy; these are the ones that count. */
$name = single_line(posted('name'));
$email = single_line(posted('email'));
$purpose = single_line(posted('purpose'));
$position = single_line(posted('position'));
$interest = single_line(posted('interest'));
$message = multi_line(posted('message'));

/* Checked before anything is measured or compared: a length taken from
   malformed bytes means nothing. */
if (!is_valid_utf8($name)) {
    fail_field('name', 'Please retype your name — some characters did not come through.');
}
if (!is_valid_utf8($email)) {
    fail_field('email', 'Please check this email address — it looks incomplete.');
}
if (!is_valid_utf8($purpose)) {
    fail_field('purpose', 'Please choose one of the listed options.');
}
if (!is_valid_utf8($position)) {
    fail_field('position', 'Please choose one of the listed positions.');
}
if (!is_valid_utf8($message)) {
    fail_field('message', 'Please retype your message — some characters did not come through.');
}

if ($name === '') {
    fail_field('name', 'Please tell us your name.');
}
if (text_length($name) < 2) {
    fail_field('name', 'Please enter your full name.');
}
if (text_length($name) > LIMITS['name']) {
    fail_field('name', 'Please keep your name under 80 characters.');
}

if ($email === '') {
    fail_field('email', 'Please enter an email address so we can reply.');
}
if (text_length($email) > LIMITS['email'] || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
    fail_field('email', 'Please check this email address — it looks incomplete.');
}

if ($purpose === '') {
    fail_field('purpose', 'Please tell us what you are looking to do.');
}
if (!array_key_exists($purpose, ALLOWED_PURPOSES)) {
    fail_field('purpose', 'Please choose one of the listed options.');
}

$purposeLabel = ALLOWED_PURPOSES[$purpose];

/* The position is part of the inquiry only when the visitor is looking
   to join PB4. Then it is required, and checked against its own list;
   otherwise it is dropped, whatever the browser sent. */
$positionLabel = '';

if ($purpose === PURPOSE_JOIN) {
    if ($position === '') {
        fail_field('position', 'Please choose the position you are interested in.');
    }
    if (!array_key_exists($position, ALLOWED_POSITIONS)) {
        fail_field('position', 'Please choose one of the listed positions.');
    }

    $positionLabel = ALLOWED_POSITIONS[$position];
}

/* Not a field the visitor controls, so it is never a reason to reject
   an inquiry: anything unrecognised is simply forgotten. */
$interestLabel = ALLOWED_INTERESTS[$interest] ?? '';

if ($message === '') {
    fail_field('message', $purpose === PURPOSE_JOIN
        ? 'Please tell us a little about yourself.'
        : 'Please tell us a little about your project.');
}
if (text_length($message) < 10) {
    fail_field('message', $purpose === PURPOSE_JOIN
        ? 'A sentence or two about your experience helps us answer properly.'
        : 'A sentence or two about the work helps us answer properly.');
}
if (text_length($message) > LIMITS['message']) {
    fail_field('message', 'Please keep your message under 2,000 characters.');
}

/* --- Compose ------------------------------------------------------
   What the visitor is looking to do is the first thing the inquiry
   says, in the subject and again in the body, so the request is
   identifiable before it is opened — an application is never mistaken
   for a project. A candidate's position rides in the subject with it,
   which is what makes the inbox sortable, and in the body on its own
   line. Where a service CTA was used, that is named on its own line;
   where it was not, the line says so rather than quietly disappearing.
   Every label is looked up in the lists above and never taken from the
   request, so none of them can carry anything into the message.

   The visitor's address is only ever used as a Reply-To, and only
   after filter_var accepted it; the sender stays the site's own
   address, in the headers and on the envelope. */
$subject = $positionLabel !== ''
    ? sprintf('Website inquiry — %s — %s — %s', $purposeLabel, $positionLabel, $name)
    : sprintf('Website inquiry — %s — %s', $purposeLabel, $name);

$lines = [
    'New inquiry from the PB4 Operations website.',
    '',
    'Name:        ' . $name,
    'Email:       ' . $email,
    'Looking to:  ' . $purposeLabel,
];

if ($positionLabel !== '') {
    $lines[] = 'Position:    ' . $positionLabel;
}

$body = implode("\n", array_merge($lines, [
    'Interest:    ' . ($interestLabel !== '' ? $interestLabel : 'Not specified'),
    'Received:    ' . gmdate('Y-m-d H:i:s') . ' UTC',
    '',
    'Message:',
    $message,
    '',
]));

$headers = [
    'From: ' . MAIL_FROM_NAME . ' <' . MAIL_FROM . '>',
    'Reply-To: ' . $email,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    'Auto-Submitted: auto-generated',
];

/* A non-ASCII subject must be encoded, or it arrives as mojibake. */
$encodedSubject = preg_match('/[^\x20-\x7E]/', $subject) === 1
    ? '=?UTF-8?B?' . base64_encode($subject) . '?='
    : $subject;

/* Local verification seam. On PHP's development server, and only with
   PB4_MAIL_SINK set in the environment, the composed message is appended
   to that file instead of being sent, so the handler can be exercised
   end to end without touching the corporate mailbox. On the host this
   branch is unreachable. */
$sink = mail_sink_path();

if ($sink !== null) {
    $record = "=== " . gmdate('c') . " ===\nTo: " . MAIL_TO . "\nSubject: {$subject}\n"
        . implode("\n", $headers) . "\n\n{$body}\n";
    $written = @file_put_contents($sink, $record, FILE_APPEND | LOCK_EX);

    if ($written === false) {
        error_log('PB4 contact form: could not write to PB4_MAIL_SINK.');
        fail_generic(500, 'We could not send your inquiry just now. Please try again, or call us at 713-255-2361.');
    }

    respond(200, ['ok' => true]);
}

/* The fifth argument sets the envelope sender, so bounces return to the
   site's own mailbox and the relay sees a sender on its own domain
   rather than the server's default account. */
$sent = @mail(
    MAIL_TO,
    $encodedSubject,
    $body,
    implode("\r\n", $headers),
    '-f' . MAIL_FROM
);

if ($sent) {
    respond(200, ['ok' => true]);
}

/* The reason stays in the server log; the visitor gets a way forward. */
error_log('PB4 contact form: mail() returned false for an otherwise valid submission.');
fail_generic(500, 'We could not send your inquiry just now. Please try again, or call us at 713-255-2361.');
