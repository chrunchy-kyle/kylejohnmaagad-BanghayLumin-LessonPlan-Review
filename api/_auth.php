
<?php

require_once __DIR__ . '/_db.php';

/**
 * Get the currently logged-in user.
 */
function currentUser(): ?array {
    return $_SESSION['user'] ?? null;
}

/**
 * Require the user to be logged in.
 */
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

/**
 * Check whether the logged-in user has the required role.
 * Temporary debug information is included for troubleshooting.
 */
function requireRole(string ...$roles): array {
    $user = requireLogin();

    $userRole = strtolower(trim((string) ($user['role'] ?? '')));

    if (!in_array($userRole, $roles, true)) {
        respond(403, [
            'success' => false,
            'message' => 'You do not have permission to perform this action.',
            'debug' => [
                'logged_in_role' => $userRole ?: 'missing',
                'allowed_roles' => $roles,
                'logged_in_email' => $user['email'] ?? 'missing'
            ]
        ]);
    }

    return $user;
}

/**
 * Check whether the current user is a Principal.
 */
function isPrincipal(): bool {
    $user = currentUser();

    if (!$user) {
        return false;
    }

    return strtolower(trim((string) ($user['role'] ?? ''))) === 'principal';
}
