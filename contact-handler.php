<?php
declare(strict_types=1);

/**
 * PB4 Operations — contact form handler.
 *
 * Receives the four fields of the website inquiry form (name, email,
 * profile, message) plus an optional subject of interest recorded by
 * the page, validates every one of them again on the server, and hands
 * the result to the site's mailbox.
 *
 * Contract with the front end (js/script.js):
 *   - POST only; anything else answers 405.
 *   - Answers JSON when the client asks for it: {"ok":true} or
 *     {"ok":false,...}; a plain HTML page otherwise, so a submission
 *     made without JavaScript still lands somewhere readable.
 *   - A field-level rejection answers 422 with "field" and "message",
 *     so the form can point at the field the visitor must correct.
 *   - "ok":true means the inquiry was accepted and handed to the mail
 *     transport. It is NOT a guarantee of delivery to the inbox.
 *
 * TODO (JF): confirm the real inbox this should deliver to once
 * hosting/email is set up — check whether a pb4operations.com mailbox
 * exists before cancelling the old Website Builder plan. Both
 * addresses below are the ones already configured for this project;
 * neither has been verified against live hosting.
 */

$to = 'info@pb4operations.com';
$fromAddress = 'website@pb4operations.com';

/**
 * Who the visitor says they are. The keys are the stable identifiers the
 * form posts — they mirror the <option> values in index.html — and the
 * labels are what goes into the e-mail. Nothing outside this list is
 * accepted, whatever the browser sent.
 */
const ALLOWED_PROFILES = [
    'homeowner' => 'Homeowner',
    'commercial_property_owner' => 'Commercial Property Owner',
    'installation_partner' => 'Company / Partner',
];

/**
 * Which CTA brought the visitor to the form. Optional, set by
 * js/script.js in a hidden field, and never typed by anyone — which is
 * exactly why it is checked here against its own list rather than
 * trusted. An unknown or missing value means no interest was recorded;
 * that is nothing the visitor can correct, so it is dropped silently
 * instead of failing the submission.
 */
const ALLOWED_INTERESTS = [
    'solar_maintenance' => 'Solar System Maintenance',
    'electrical' => 'Electrical',
    'battery_storage' => 'Battery Storage Installation',
    'construction' => 'Construction',
    'partner_programs' => 'Partner Programs',
];

const LIMITS = [
    'name' => 80,
    'email' => 254,
    'message' => 2000,
];

header('X-Content-Type-Options: nosniff');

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

/**
 * Collapses newlines and control characters. Anything that reaches an
 * e-mail header goes through this first: a CR or LF in a header value
 * is how header injection starts.
 */
function single_line(string $value): string
{
    $value = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $value) ?? '';

    return trim(preg_replace('/\s{2,}/u', ' ', $value) ?? '');
}

/** Keeps the body readable: real line breaks stay, control bytes do not. */
function multi_line(string $value): string
{
    $value = str_replace(["\r\n", "\r"], "\n", $value);
    $value = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/u', '', $value) ?? '';

    return trim($value);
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

/* --- Method ------------------------------------------------------- */
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    respond(405, ['ok' => false, 'message' => 'This endpoint only accepts form submissions.']);
}

/* --- Honeypot -----------------------------------------------------
   Real visitors never see or fill #company (moved off-screen in CSS).
   A filled one is dropped silently: the bot is told nothing useful. */
if (single_line(posted('company')) !== '') {
    respond(200, ['ok' => true]);
}

/* --- Fields -------------------------------------------------------
   Every field is validated here independently of the browser. The
   front end's rules are a courtesy; these are the ones that count. */
$name = single_line(posted('name'));
$email = single_line(posted('email'));
$profile = single_line(posted('profile'));
$interest = single_line(posted('interest'));
$message = multi_line(posted('message'));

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

if ($profile === '') {
    fail_field('profile', 'Please tell us how you are reaching out.');
}
if (!array_key_exists($profile, ALLOWED_PROFILES)) {
    fail_field('profile', 'Please choose one of the listed profiles.');
}

$profileLabel = ALLOWED_PROFILES[$profile];

/* Not a field the visitor controls, so it is never a reason to reject
   an inquiry: anything unrecognised is simply forgotten. */
$interestLabel = ALLOWED_INTERESTS[$interest] ?? '';

if ($message === '') {
    fail_field('message', 'Please tell us a little about your project.');
}
if (text_length($message) < 10) {
    fail_field('message', 'A sentence or two about the work helps us answer properly.');
}
if (text_length($message) > LIMITS['message']) {
    fail_field('message', 'Please keep your message under 2,000 characters.');
}

/* --- Compose ------------------------------------------------------
   Who is writing is the first thing the inquiry says, in the subject
   and again in the body, so the request is identifiable before it is
   opened. Where a service CTA was used, that is named on its own
   line; where it was not, the line says so rather than quietly
   disappearing. Both values are looked up in the two lists above and
   never taken from the request, so neither can carry anything into
   the message.

   The visitor's address is only ever used as a Reply-To, and only
   after filter_var accepted it; the envelope sender stays the site's
   own address. */
$subject = sprintf('Website inquiry — %s — %s', $profileLabel, $name);

$body = implode("\n", [
    'New inquiry from the PB4 Operations website.',
    '',
    'Name:     ' . $name,
    'Email:    ' . $email,
    'Profile:  ' . $profileLabel,
    'Interest: ' . ($interestLabel !== '' ? $interestLabel : 'Not specified'),
    'Received: ' . gmdate('Y-m-d H:i:s') . ' UTC',
    '',
    'Message:',
    $message,
    '',
]);

$headers = [
    'From: PB4 Operations Website <' . $fromAddress . '>',
    'Reply-To: ' . $email,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    'Auto-Submitted: auto-generated',
];

/* Local verification seam. With PB4_MAIL_SINK pointing at a writable
   file, the composed message is appended there instead of being sent,
   so the handler can be exercised end to end without touching the
   corporate mailbox. Unset — which is the case in production — this
   branch never runs. */
$sink = getenv('PB4_MAIL_SINK');

if (is_string($sink) && $sink !== '') {
    $record = "=== " . gmdate('c') . " ===\nTo: {$to}\nSubject: {$subject}\n"
        . implode("\n", $headers) . "\n\n{$body}\n";
    $written = @file_put_contents($sink, $record, FILE_APPEND | LOCK_EX);

    if ($written === false) {
        error_log('PB4 contact form: could not write to PB4_MAIL_SINK.');
        respond(500, ['ok' => false, 'message' => 'We could not send your inquiry just now. Please try again, or call us at 713-255-2361.']);
    }

    respond(200, ['ok' => true]);
}

$sent = @mail(
    $to,
    '=?UTF-8?B?' . base64_encode($subject) . '?=',
    $body,
    implode("\r\n", $headers)
);

if ($sent) {
    respond(200, ['ok' => true]);
}

/* The reason stays in the server log; the visitor gets a way forward. */
error_log('PB4 contact form: mail() returned false for an otherwise valid submission.');
respond(500, ['ok' => false, 'message' => 'We could not send your inquiry just now. Please try again, or call us at 713-255-2361.']);
