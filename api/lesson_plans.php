<?php
require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

$method = method();
$pdo = db();

if ($method === 'GET') {
    $user = requireLogin();

    // Weekly compliance report
    if (($_GET['view'] ?? '') === 'compliance') {
        requireRole('principal');

        $week = $_GET['week'] ?? '';

        if (!validWeek($week)) {
            respond(422, [
                'success' => false,
                'message' => 'Provide a valid week, such as 2026-W48.'
            ]);
        }

        $stmt = $pdo->prepare(
            "SELECT
                t.id AS teacher_id,
                t.name AS teacher_name,
                lp.id AS lesson_plan_id,
                lp.subject,
                lp.status,
                lp.submitted_at,
                lp.due_at
             FROM teachers t
             LEFT JOIN lesson_plans lp
                ON lp.teacher_id = t.id AND lp.week = ?
             WHERE t.role = 'teacher'
             ORDER BY t.name"
        );
        $stmt->execute([$week]);

        $rows = $stmt->fetchAll();

        foreach ($rows as &$row) {
            $row['compliance'] = complianceStatus(
                $row['lesson_plan_id'] ? $row : null,
                $week
            );
        }
        unset($row);

        respond(200, [
            'success' => true,
            'week' => $week,
            'data' => $rows
        ]);
    }

    [$page, $limit, $offset] = pagination();

    $where = [];
    $params = [];

    if ($user['role'] === 'teacher') {
        $where[] = 'lp.teacher_id = ?';
        $params[] = $user['id'];
    }

    if (!empty($_GET['week'])) {
        $where[] = 'lp.week = ?';
        $params[] = $_GET['week'];
    }

    if (!empty($_GET['status'])) {
        $allowedStatuses = ['submitted', 'approved', 'returned'];

        if (!in_array($_GET['status'], $allowedStatuses, true)) {
            respond(422, ['success' => false, 'message' => 'Invalid status.']);
        }

        $where[] = 'lp.status = ?';
        $params[] = $_GET['status'];
    }

    if (!empty($_GET['search'])) {
        $where[] = '(lp.subject LIKE ? OR t.name LIKE ?)';
        $search = '%' . trim($_GET['search']) . '%';
        $params[] = $search;
        $params[] = $search;
    }

    $whereSql = $where ? 'WHERE ' . implode(' AND ', $where) : '';

    $countStmt = $pdo->prepare(
        "SELECT COUNT(*)
         FROM lesson_plans lp
         JOIN teachers t ON t.id = lp.teacher_id
         {$whereSql}"
    );
    $countStmt->execute($params);
    $total = (int) $countStmt->fetchColumn();

    $stmt = $pdo->prepare(
        "SELECT
            lp.id,
            lp.teacher_id,
            t.name AS teacher_name,
            lp.week,
            lp.subject,
            lp.file_path,
            lp.status,
            lp.due_at,
            lp.submitted_at
         FROM lesson_plans lp
         JOIN teachers t ON t.id = lp.teacher_id
         {$whereSql}
         ORDER BY lp.submitted_at DESC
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

// Submit a new lesson plan
if ($method === 'POST') {
    $user = requireRole('teacher');

    $data = input();
    requireFields($data, ['week', 'subject']);

    if (!validWeek($data['week'])) {
        respond(422, [
            'success' => false,
            'message' => 'Week must use YYYY-Www format, for example 2026-W48.'
        ]);
    }

    $filePath = uploadLessonFile();

    $stmt = $pdo->prepare(
        "INSERT INTO lesson_plans
            (teacher_id, week, subject, file_path, status, due_at, submitted_at)
         VALUES (?, ?, ?, ?, 'submitted', ?, NOW())"
    );

    try {
        $stmt->execute([
            $user['id'],
            $data['week'],
            trim($data['subject']),
            $filePath,
            weekDeadline($data['week'])
        ]);
    } catch (PDOException $e) {
        deleteLessonFile($filePath);

        if ($e->getCode() === '23000') {
            respond(409, [
                'success' => false,
                'message' => 'Could not submit the lesson plan. Check the teacher and week.'
            ]);
        }

        throw $e;
    }

    respond(201, [
        'success' => true,
        'message' => 'Lesson plan submitted successfully.',
        'id' => (int) $pdo->lastInsertId()
    ]);
}

// Update, approve, or return a lesson plan
if ($method === 'PUT') {
    $user = requireLogin();
    $id = getId();

    if ($id < 1) {
        respond(400, ['success' => false, 'message' => 'Lesson plan ID is required.']);
    }

    $stmt = $pdo->prepare('SELECT * FROM lesson_plans WHERE id = ?');
    $stmt->execute([$id]);
    $plan = $stmt->fetch();

    if (!$plan) {
        respond(404, ['success' => false, 'message' => 'Lesson plan not found.']);
    }

    $data = input();
    $action = $_GET['action'] ?? ($data['action'] ?? '');

    // Principal approval or return
    if ($action === 'approve' || $action === 'return') {
        requireRole('principal');

        if ($plan['status'] !== 'submitted') {
            respond(409, [
                'success' => false,
                'message' => 'Only submitted lesson plans can be reviewed.'
            ]);
        }

        $newStatus = $action === 'approve' ? 'approved' : 'returned';

        $update = $pdo->prepare(
            'UPDATE lesson_plans SET status = ? WHERE id = ?'
        );
        $update->execute([$newStatus, $id]);

        respond(200, [
            'success' => true,
            'message' => "Lesson plan {$newStatus} successfully.",
            'status' => $newStatus
        ]);
    }

    // Teachers can revise only their own plans.
    requireRole('teacher');

    if ((int) $plan['teacher_id'] !== (int) $user['id']) {
        respond(403, ['success' => false, 'message' => 'You can only edit your own lesson plans.']);
    }

    if ($plan['status'] === 'approved') {
        respond(409, [
            'success' => false,
            'message' => 'Approved lesson plans cannot be edited.'
        ]);
    }

    $week = $data['week'] ?? $plan['week'];
    $subject = trim($data['subject'] ?? $plan['subject']);

    if (!validWeek($week) || $subject === '') {
        respond(422, ['success' => false, 'message' => 'Valid week and subject are required.']);
    }

    $filePath = $plan['file_path'];

    // A replacement file is optional.
    if (isset($_FILES['file']) && $_FILES['file']['error'] !== UPLOAD_ERR_NO_FILE) {
        $filePath = uploadLessonFile();
    }

    $update = $pdo->prepare(
        "UPDATE lesson_plans
         SET week = ?, subject = ?, file_path = ?,
             status = 'submitted', due_at = ?, submitted_at = NOW()
         WHERE id = ? AND teacher_id = ?"
    );

    try {
        $update->execute([
            $week,
            $subject,
            $filePath,
            weekDeadline($week),
            $id,
            $user['id']
        ]);
    } catch (Throwable $e) {
        if ($filePath !== $plan['file_path']) {
            deleteLessonFile($filePath);
        }
        throw $e;
    }

    if ($filePath !== $plan['file_path']) {
        deleteLessonFile($plan['file_path']);
    }

    respond(200, [
        'success' => true,
        'message' => 'Lesson plan revised and submitted successfully.'
    ]);
}

// Delete a lesson plan
if ($method === 'DELETE') {
    $user = requireLogin();
    $id = getId();

    if ($id < 1) {
        respond(400, ['success' => false, 'message' => 'Lesson plan ID is required.']);
    }

    $stmt = $pdo->prepare('SELECT * FROM lesson_plans WHERE id = ?');
    $stmt->execute([$id]);
    $plan = $stmt->fetch();

    if (!$plan) {
        respond(404, ['success' => false, 'message' => 'Lesson plan not found.']);
    }

    if ($user['role'] === 'teacher') {
        if ((int) $plan['teacher_id'] !== (int) $user['id']) {
            respond(403, ['success' => false, 'message' => 'You can only delete your own plans.']);
        }

        if ($plan['status'] === 'approved') {
            respond(403, ['success' => false, 'message' => 'Approved plans cannot be deleted.']);
        }
    } elseif ($user['role'] !== 'principal') {
        respond(403, ['success' => false, 'message' => 'Permission denied.']);
    }

    $delete = $pdo->prepare('DELETE FROM lesson_plans WHERE id = ?');
    $delete->execute([$id]);

    deleteLessonFile($plan['file_path']);

    respond(200, [
        'success' => true,
        'message' => 'Lesson plan deleted successfully.'
    ]);
}

respond(405, ['success' => false, 'message' => 'Method not allowed.']);
