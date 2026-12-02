<?php
require_once __DIR__ . '/_db.php';

try {
    $stmt = db()->query(
        'SELECT id, name, email, role, profile_image FROM teachers LIMIT 1'
    );

    $users = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $stmt = db()->query(
        'SELECT setting_key, setting_value FROM app_settings LIMIT 5'
    );

    $settings = $stmt->fetchAll(PDO::FETCH_ASSOC);

    respond(200, [
        'success' => true,
        'teachers_query' => 'OK',
        'app_settings_query' => 'OK',
        'settings' => $settings
    ]);
} catch (Throwable $e) {
    error_log($e->getMessage());

    respond(500, [
        'success' => false,
        'message' => 'Database test failed.'
    ]);
}