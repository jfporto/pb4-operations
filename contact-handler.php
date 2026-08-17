<?php
declare(strict_types=1);

// TODO (JF): confirm the real inbox this should deliver to once hosting/email
// is set up (briefing section 8 — check whether a pb4operations.com mailbox
// exists before cancelling the old Website Builder plan).
$to = 'info@pb4operations.com';
$fromAddress = 'website@pb4operations.com';

header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Method not allowed']);
    exit;
}

// Honeypot field: real visitors never see or fill #company (hidden off-screen in CSS).
if (trim($_POST['company'] ?? '') !== '') {
    echo json_encode(['ok' => true]);
    exit;
}

function clean_field(string $value): string {
    return trim(preg_replace('/[\r\n]+/', ' ', $value));
}

$name = clean_field($_POST['name'] ?? '');
$contactMethod = clean_field($_POST['contactMethod'] ?? '');
$message = trim($_POST['message'] ?? '');

if ($name === '' || $contactMethod === '' || $message === '') {
    http_response_code(422);
    echo json_encode(['ok' => false, 'error' => 'Missing required fields']);
    exit;
}

$replyTo = filter_var($contactMethod, FILTER_VALIDATE_EMAIL) ? $contactMethod : $fromAddress;

$subject = 'New contact form submission — PB4 Operations website';
$body = "Name: $name\r\nEmail/Phone: $contactMethod\r\n\r\nMessage:\r\n$message\r\n";

$headers = "From: PB4 Operations Website <$fromAddress>\r\n";
$headers .= "Reply-To: $replyTo\r\n";
$headers .= "Content-Type: text/plain; charset=UTF-8\r\n";

$sent = mail($to, $subject, $body, $headers);

if ($sent) {
    echo json_encode(['ok' => true]);
} else {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Unable to send message']);
}
