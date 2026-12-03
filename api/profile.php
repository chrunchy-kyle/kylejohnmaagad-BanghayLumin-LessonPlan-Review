
<?php
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/_auth.php';

/**
 * Save an uploaded image and return its relative path.
 */
function saveProfileImage(string $field, string $folder): string {
    if (
        !isset($_FILES[$field]) ||
        $_FILES[$field]['error'] === UPLOAD_ERR_NO_FILE
    ) {
        respond(422, [
            'success' => false,
            'message' => 'Please select an image.'
        ]);
    }

    $file = $_FILES[$field];

    if ($file['error'] !== UPLOAD_ERR_OK) {
        respond(422, [
            'success' => false,
            'message' => 'The image upload failed.'
        ]);
    }

    if ($file['size'] > 5 * 1024 * 1024) {
        respond(422, [
            'success' => false,
            'message' => 'Image must not exceed 5 MB.'
        ]);
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($file['tmp_name']);

    $allowed = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp'
    ];

    if (!isset($allowed[$mime])) {
        respond(422, [
            'success' => false,
            'message' => 'Only JPG, PNG, and WEBP images are allowed.'
        ]);
    }

    $projectRoot = dirname(__DIR__);
    $uploadDirectory = $projectRoot . '/uploads/' . $folder;

    if (!is_dir($uploadDirectory)) {
        if (
            !mkdir($uploadDirectory, 0755, true) &&
            !is_dir($uploadDirectory)
        ) {
            respond(500, [
                'success' => false,
                'message' => 'Could not create the image folder.'
            ]);
        }
    }

    $filename = bin2hex(random_bytes(16)) . '.' . $allowed[$mime];
    $destination = $uploadDirectory . '/' . $filename;

    if (!move_uploaded_file($file['tmp_name'], $destination)) {
        respond(500, [
            'success' => false,
            'message' => 'Could not save the uploaded image.'
        ]);
    }

    return 'uploads/' . $folder . '/' . $filename;
}

// GET: Load current user's profile and system avatar
if (method() === 'GET') {
    $user = requireLogin();

    $stmt = db()->prepare(
        'SELECT id, name, email, role, profile_image
         FROM teachers
         WHERE id = ?
         LIMIT 1'
    );

    $stmt->execute([(int) $user['id']]);
    $profile = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$profile) {
        respond(404, [
            'success' => false,
            'message' => 'User profile not found.'
        ]);
    }

    $_SESSION['user'] = $profile;

    $setting = db()->prepare(
        'SELECT setting_value
         FROM app_settings
         WHERE setting_key = ?
         LIMIT 1'
    );

    $setting->execute(['system_avatar']);
    $systemAvatar = $setting->fetchColumn();

    respond(200, [
        'success' => true,
        'user' => $profile,
        'system_avatar' => $systemAvatar ?: null
    ]);
}

// POST: Update profile or system avatar
if (method() === 'POST') {
    $user = requireLogin();
    $data = input();
    $action = $data['action'] ?? '';

    // Update logged-in user's profile
    if ($action === 'update_profile') {
        $name = trim((string) ($data['name'] ?? ''));

        if ($name === '') {
            respond(422, [
                'success' => false,
                'message' => 'Name is required.'
            ]);
        }

        if (mb_strlen($name) > 150) {
            respond(422, [
                'success' => false,
                'message' => 'Name must not exceed 150 characters.'
            ]);
        }

        $stmt = db()->prepare(
            'SELECT profile_image
             FROM teachers
             WHERE id = ?
             LIMIT 1'
        );

        $stmt->execute([(int) $user['id']]);
        $oldImage = $stmt->fetchColumn();

        $imagePath = $oldImage ?: null;

        if (
            isset($_FILES['profile_image']) &&
            $_FILES['profile_image']['error'] !== UPLOAD_ERR_NO_FILE
        ) {
            $imagePath = saveProfileImage(
                'profile_image',
                'profiles'
            );
        }

        $update = db()->prepare(
            'UPDATE teachers
             SET name = ?, profile_image = ?
             WHERE id = ?'
        );

        $update->execute([
            $name,
            $imagePath,
            (int) $user['id']
        ]);

        $refresh = db()->prepare(
            'SELECT id, name, email, role, profile_image
             FROM teachers
             WHERE id = ?
             LIMIT 1'
        );

        $refresh->execute([(int) $user['id']]);
        $updatedUser = $refresh->fetch(PDO::FETCH_ASSOC);

        if (!$updatedUser) {
            respond(500, [
                'success' => false,
                'message' => 'Could not reload updated profile.'
            ]);
        }

        $_SESSION['user'] = $updatedUser;

        respond(200, [
            'success' => true,
            'message' => 'Profile updated successfully.',
            'user' => $updatedUser
        ]);
    }

    // Only Principal can change the system avatar
    if ($action === 'update_system_avatar') {
        requireRole('principal');

        $imagePath = saveProfileImage(
            'system_avatar',
            'branding'
        );

        $stmt = db()->prepare(
            'INSERT INTO app_settings (setting_key, setting_value)
             VALUES (?, ?)
             ON DUPLICATE KEY UPDATE
             setting_value = VALUES(setting_value)'
        );

        $stmt->execute([
            'system_avatar',
            $imagePath
        ]);

        respond(200, [
            'success' => true,
            'message' => 'BanghayLumina system avatar updated.',
            'system_avatar' => $imagePath
        ]);
    }

    respond(400, [
        'success' => false,
        'message' => 'Invalid profile action.'
    ]);
}

respond(405, [
    'success' => false,
    'message' => 'Method not allowed.'
]);
