<?php
require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_auth.php';

$method = method();
$pdo = db();

if ($method === 'GET') {
    $user = requireLogin();

    [$page, $limit, $offset] = pagination();

    $where = [];
    $params = [];

    if ($user['role'] === 'teacher') {
        $where[] = 'lp.teacher_id = ?';
        $params[] = $user['id'];
    }

    if (!empty($_GET['lesson_plan_id'])) {
        $where[] = 'rn.lesson_plan_id = ?';
        $params[] = (int) $_GET['lesson_plan_id'];
    }

    $whereSql = $where ? 'WHERE ' . implode(' AND ', $where) : '';

    $countStmt = $pdo->prepare(
        "SELECT COUNT(*)
         FROM review_notes rn
         JOIN lesson_plans lp ON lp.id = rn.lesson_plan_id
         {$whereSql}"
    );
    $countStmt->execute($params);
    $total = (int) $countStmt->fetchColumn();

    $stmt = $pdo->prepare(
        "SELECT
            rn.id,
            rn.lesson_plan_id,
            rn.principal_id,
            p.name AS principal_name,
            rn.note,
            rn.created_at,
            lp.subject,
            lp.week,
            lp.teacher_id
         FROM review_notes rn
         JOIN teachers p ON p.id = rn.principal_id
         JOIN lesson_plans lp ON lp.id = rn.lesson_plan_id
         {$whereSql}
         ORDER BY rn.created_at DESC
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
    $user = requireRole('principal');
    $data = input();

    requireFields($data, ['lesson_plan_id', 'note']);

    $planId = (int) $data['lesson_plan_id'];

    $check = $pdo->prepare('SELECT id FROM lesson_plans WHERE id = ?');
    $check->execute([$planId]);

    if (!$check->fetch()) {
        respond(404, ['success' => false, 'message' => 'Lesson plan not found.']);
    }

    $stmt = $pdo->prepare(
        'INSERT INTO review_notes (lesson_plan_id, principal_id, note)
         VALUES (?, ?, ?)'
    );
    $stmt->execute([
        $planId,
        $user['id'],
        trim($data['note'])
    ]);

    respond(201, [
        'success' => true,
        'message' => 'Review note created successfully.',
        'id' => (int) $pdo->lastInsertId()
    ]);
}

if ($method === 'PUT') {
    requireRole('principal');

    $id = getId();
    $data = input();

    if ($id < 1) {
        respond(400, ['success' => false, 'message' => 'Review note ID is required.']);
    }

    requireFields($data, ['note']);

    $stmt = $pdo->prepare(
        'UPDATE review_notes SET note = ? WHERE id = ?'
    );
    $stmt->execute([trim($data['note']), $id]);

    if ($stmt->rowCount() === 0) {
        $check = $pdo->prepare('SELECT id FROM review_notes WHERE id = ?');
        $check->execute([$id]);

        if (!$check->fetch()) {
            respond(404, ['success' => false, 'message' => 'Review note not found.']);
        }
    }

    respond(200, [
        'success' => true,
        'message' => 'Review note updated successfully.'
    ]);
}

if ($method === 'DELETE') {
    requireRole('principal');

    $id = getId();

    if ($id < 1) {
        respond(400, ['success' => false, 'message' => 'Review note ID is required.']);
    }

    $stmt = $pdo->prepare('DELETE FROM review_notes WHERE id = ?');
    $stmt->execute([$id]);

    if ($stmt->rowCount() === 0) {
        respond(404, ['success' => false, 'message' => 'Review note not found.']);
    }

    respond(200, [
        'success' => true,
        'message' => 'Review note deleted successfully.'
    ]);
}

respond(405, ['success' => false, 'message' => 'Method not allowed.']);
