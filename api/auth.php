<?php
require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_auth.php';

$method = method();

if ($method === 'POST') {
    $data = input();

    // LOGOUT
    if (($data['action'] ?? '') === 'logout') {
        $_SESSION = [];

        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();

            setcookie(session_name(), '', [
                'expires' => time() - 42000,
                'path' => $params['path'],
                'domain' => $params['domain'],
                'secure' => $params['secure'],
                'httponly' => $params['httponly'],
                'samesite' => 'Lax'
            ]);
        }

        session_destroy();

        respond(200, [
            'success' => true,
            'message' => 'Logged out successfully.'
        ]);
    }

    // LOGIN
    requireFields($data, ['email', 'password']);

    $stmt = db()->prepare(
        'SELECT id, name, email, password, role
         FROM teachers
         WHERE email = ?
         LIMIT 1'
    );

    $stmt->execute([trim($data['email'])]);

    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$user || !password_verify(
        $data['password'],
        $user['password']
    )) {
        respond(401, [
            'success' => false,
            'message' => 'Invalid email or password.'
        ]);
    }

    // Create authenticated session
    session_regenerate_id(true);

    unset($user['password']);

    $_SESSION['user'] = $user;

    respond(200, [
        'success' => true,
        'message' => 'Login successful.',
        'user' => $user
    ]);
}

// CHECK LOGIN
if ($method === 'GET') {
    $user = requireLogin();

    respond(200, [
        'success' => true,
        'user' => $user
    ]);
}

respond(405, [
    'success' => false,
    'message' => 'Method not allowed.'
]);
