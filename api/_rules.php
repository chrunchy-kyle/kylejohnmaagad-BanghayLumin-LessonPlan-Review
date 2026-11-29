<?php
require_once __DIR__ . '/_db.php';

function validWeek(string $week): bool {
    return preg_match('/^\d{4}-W\d{2}$/', $week) === 1;
}

function weekDeadline(string $week): string {
    if (!validWeek($week)) {
        respond(422, [
            'success' => false,
            'message' => 'Week must use the YYYY-Www format.'
        ]);
    }

    $date = new DateTime();
    $date->setISODate(
        (int) substr($week, 0, 4),
        (int) substr($week, 6, 2),
        5
    );
    $date->setTime(17, 0, 0);

    return $date->format('Y-m-d H:i:s');
}

function complianceStatus(?array $plan, string $week): string {
    if (!$plan) {
        return 'missing';
    }

    $deadline = $plan['due_at'] ?: weekDeadline($week);

    return strtotime($plan['submitted_at']) <= strtotime($deadline)
        ? 'on time'
        : 'late';
}

function uploadLessonFile(string $field = 'file'): string {
    if (!isset($_FILES[$field]) || $_FILES[$field]['error'] === UPLOAD_ERR_NO_FILE) {
        respond(422, [
            'success' => false,
            'message' => 'Please select a lesson plan file.'
        ]);
    }

    $file = $_FILES[$field];

    if ($file['error'] !== UPLOAD_ERR_OK) {
        respond(422, [
            'success' => false,
            'message' => 'File upload failed.'
        ]);
    }

    if ($file['size'] > 10 * 1024 * 1024) {
        respond(422, [
            'success' => false,
            'message' => 'Maximum file size is 10 MB.'
        ]);
    }

    $allowed = [
        'pdf' => 'application/pdf',
        'doc' => 'application/msword',
        'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];

    $extension = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);

    if (!isset($allowed[$extension]) || $allowed[$extension] !== $mime) {
        respond(422, [
            'success' => false,
            'message' => 'Only PDF, DOC, and DOCX files are allowed.'
        ]);
    }

    $uploadDir = dirname(__DIR__) . '/uploads/';

    if (!is_dir($uploadDir) && !mkdir($uploadDir, 0755, true)) {
        respond(500, [
            'success' => false,
            'message' => 'Could not create upload directory.'
        ]);
    }

    $filename = bin2hex(random_bytes(16)) . '.' . $extension;
    $destination = $uploadDir . $filename;

    if (!move_uploaded_file($file['tmp_name'], $destination)) {
        respond(500, [
            'success' => false,
            'message' => 'Could not save uploaded file.'
        ]);
    }

    return 'uploads/' . $filename;
}

function deleteLessonFile(?string $path): void {
    if (!$path || !str_starts_with($path, 'uploads/')) {
        return;
    }

    $base = realpath(dirname(__DIR__) . '/uploads');
    $file = realpath(dirname(__DIR__) . '/' . $path);

    if ($base && $file && str_starts_with($file, $base . DIRECTORY_SEPARATOR) && is_file($file)) {
        unlink($file);
    }
}
