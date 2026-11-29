<?php
require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_auth.php';

$method = method();

if ($method === 'GET') {
    requireRole('principal');

    [$page, $limit, $offset] = pagination();
    $search = trim($_GET['search'] ?? '');

    $where = "WHERE role = 'teacher'";
    $params = [];

    if ($search !== '') {
        $where .= ' AND (name LIKE ? OR email LIKE ?)';
        $params[] = "%{$search}%";
        $params[] = "%{$search}%";
    }

    $countStmt = db()->prepare("SELECT COUNT(*) FROM teachers {$where}");
    $countStmt->execute($params);
    $total = (int) $countStmt->fetchColumn();

    $stmt = db()->prepare(
        "SELECT id, name, email, role, created_at
         FROM teachers
         {$where}
         ORDER BY name ASC
         LIMIT {$limit} OFFSET {$offset}"
    );
    $stmt->execute($params);

    respond(200, [
        'success' => true,
        'data' => $stmt->fetchAll(),
        'pagination' => [
            'page' => $page,
            'limit' => $limit,
            'total' => $total,
            'pages' => (int) ceil($total / $limit)
        ]
    ]);
}

if ($method === 'POST') {
    requireRole('principal');

    $data = input();
    requireFields($data, ['name', 'email', 'password']);

    if (!filter_var($data['email'], FILTER_VALIDATE_EMAIL)) {
        respond(422, ['success' => false, 'message' => 'Invalid email address.']);
    }

    if (strlen($data['password']) < 8) {
        respond(422, ['success' => false, 'message' => 'Password must be at least 8 characters.']);
    }

    $stmt = db()->prepare(
        'INSERT INTO teachers (name, email, password, role)
         VALUES (?, ?, ?, ?)'
    );

    try {
        $stmt->execute([
            trim($data['name']),
            trim($data['email']),
            password_hash($data['password'], PASSWORD_DEFAULT),
            'teacher'
        ]);
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            respond(409, ['success' => false, 'message' => 'Email already exists.']);
        }
        throw $e;
    }

    respond(201, [
        'success' => true,
        'message' => 'Teacher created successfully.',
        'id' => (int) db()->lastInsertId()
    ]);
}

if ($method === 'PUT') {
    requireRole('principal');

    $id = getId();
    $data = input();

    if ($id < 1) {
        respond(400, ['success' => false, 'message' => 'Teacher ID is required.']);
    }

    requireFields($data, ['name', 'email']);

    if (!filter_var($data['email'], FILTER_VALIDATE_EMAIL)) {
        respond(422, ['success' => false, 'message' => 'Invalid email address.']);
    }

    $stmt = db()->prepare(
        "UPDATE teachers
         SET name = ?, email = ?
         WHERE id = ? AND role = 'teacher'"
    );
    $stmt->execute([
        trim($data['name']),
        trim($data['email']),
        $id
    ]);

    if ($stmt->rowCount() === 0) {
        $check = db()->prepare("SELECT id FROM teachers WHERE id = ? AND role = 'teacher'");
        $check->execute([$id]);

        if (!$check->fetch()) {
            respond(404, ['success' => false, 'message' => 'Teacher not found.']);
        }
    }

    if (!empty($data['password'])) {
        if (strlen($data['password']) < 8) {
            respond(422, ['success' => false, 'message' => 'Password must be at least 8 characters.']);
        }

        $passwordStmt = db()->prepare(
            "UPDATE teachers SET password = ? WHERE id = ? AND role = 'teacher'"
        );
        $passwordStmt->execute([
            password_hash($data['password'], PASSWORD_DEFAULT),
            $id
        ]);
    }

    respond(200, ['success' => true, 'message' => 'Teacher updated successfully.']);
}

if ($method === 'DELETE') {
    requireRole('principal');

    $id = getId();

    if ($id < 1) {
        respond(400, ['success' => false, 'message' => 'Teacher ID is required.']);
    }

    try {
        $stmt = db()->prepare("DELETE FROM teachers WHERE id = ? AND role = 'teacher'");
        $stmt->execute([$id]);
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            respond(409, [
                'success' => false,
                'message' => 'Cannot delete this teacher because related records exist.'
            ]);
        }
        throw $e;
    }

    if ($stmt->rowCount() === 0) {
        respond(404, ['success' => false, 'message' => 'Teacher not found.']);
    }

    respond(200, ['success' => true, 'message' => 'Teacher deleted successfully.']);
}

respond(405, ['success' => false, 'message' => 'Method not allowed.']);
