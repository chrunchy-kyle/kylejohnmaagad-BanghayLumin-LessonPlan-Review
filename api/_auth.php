<?php
require_once __DIR__ . '/_db.php';

function currentUser(): ?array {
    return $_SESSION['user'] ?? null;
}

function requireLogin(): array {
    $user = currentUser();

    if (!$user) {
        respond(401, [
            'success' => false,
            'message' => 'Please log in first.'
        ]);
    }

    return $user;
}

function requireRole(string ...$roles): array {
    $user = requireLogin();

    if (!in_array($user['role'], $roles, true)) {
        respond(403, [
            'success' => false,
            'message' => 'You do not have permission to perform this action.'
        ]);
    }

    return $user;
}

function isPrincipal(): bool {
    $user = currentUser();

    return $user !== null && $user['role'] === 'principal';
}
