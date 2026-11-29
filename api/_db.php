<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');

// Start PHP session
if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'httponly' => true,
        'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'samesite' => 'Lax'
    ]);

    session_start();
}

function respond(int $status, array $data): never {
    json_out($data, $status);
}

function input(): array {
    $contentType = $_SERVER['CONTENT_TYPE'] ?? '';

    if (str_contains($contentType, 'application/json')) {
        return json_in();
    }

    return $_POST;
}

function method(): string {
    $requestMethod = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

    if ($requestMethod === 'POST' && isset($_POST['_method'])) {
        $override = strtoupper((string) $_POST['_method']);

        if (in_array($override, ['PUT', 'DELETE'], true)) {
            return $override;
        }
    }

    return $requestMethod;
}

function getId(): int {
    return max(0, (int) ($_GET['id'] ?? 0));
}

function requireFields(array $data, array $fields): void {
    foreach ($fields as $field) {
        if (!isset($data[$field]) || trim((string) $data[$field]) === '') {
            respond(422, [
                'success' => false,
                'message' => "The {$field} field is required."
            ]);
        }
    }
}

function pagination(): array {
    $page = max(1, (int) ($_GET['page'] ?? 1));
    $limit = min(100, max(1, (int) ($_GET['limit'] ?? 20)));
    $offset = ($page - 1) * $limit;

    return [$page, $limit, $offset];
}
