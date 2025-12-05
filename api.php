<?php
header('Content-Type: application/json; charset=utf-8');

$action       = isset($_GET['action']) ? $_GET['action'] : '';
$configFile   = __DIR__ . '/data.json';
$bookingsFile = __DIR__ . '/bookings.json';

function readJsonFile($path, $default = []) {
    if (!file_exists($path)) {
        return $default;
    }
    $raw = file_get_contents($path);
    if ($raw === false || $raw === '') {
        return $default;
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        return $default;
    }
    return $data;
}

function writeJsonFile($path, $data) {
    $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    return file_put_contents($path, $json) !== false;
}

function cleanBookingsArray(&$bookings) {
    if (!is_array($bookings)) {
        $bookings = [];
        return;
    }
    foreach ($bookings as $k => $v) {
        if (trim((string)$v) === '') {
            unset($bookings[$k]);
        }
    }
}

// config con campi extra
$config = readJsonFile($configFile, [
    'days'          => [],
    'slots'         => [],
    'students'      => [],
    'studentColors' => [],
    'dayColors'     => [],
    'adminPassword' => '1234'
]);

if (!isset($config['studentColors']) || !is_array($config['studentColors'])) {
    $config['studentColors'] = [];
}
if (!isset($config['dayColors']) || !is_array($config['dayColors'])) {
    $config['dayColors'] = [];
}
if (!isset($config['adminPassword']) || !is_string($config['adminPassword']) || $config['adminPassword'] === '') {
    $config['adminPassword'] = '1234';
}

switch ($action) {

    case 'config':
        echo json_encode([
            'days'          => $config['days'],
            'slots'         => $config['slots'],
            'students'      => $config['students'],
            'studentColors' => $config['studentColors'],
            'dayColors'     => $config['dayColors']
        ]);
        break;

    case 'bookings':
        $bookings = readJsonFile($bookingsFile, []);
        cleanBookingsArray($bookings);
        echo json_encode($bookings);
        break;

    case 'book':
        $inputRaw = file_get_contents('php://input');
        $input    = json_decode($inputRaw, true);

        if (!is_array($input) || !isset($input['day']) || !isset($input['slot'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Parametri mancanti']);
            break;
        }

        $day     = (string) $input['day'];
        $slot    = (string) $input['slot'];
        $student = isset($input['student']) ? trim((string) $input['student']) : '';

        $bookings = readJsonFile($bookingsFile, []);
        cleanBookingsArray($bookings);

        $key = $day . '|' . $slot;

        if ($student === '') {
            unset($bookings[$key]);
        } else {
            $bookings[$key] = $student;
        }

        if (!writeJsonFile($bookingsFile, $bookings)) {
            http_response_code(500);
            echo json_encode(['error' => 'Impossibile salvare le prenotazioni']);
            break;
        }

        echo json_encode(['ok' => true]);
        break;

    case 'swap':
        $inputRaw = file_get_contents('php://input');
        $input    = json_decode($inputRaw, true);

        if (
            !is_array($input) ||
            !isset($input['fromDay'], $input['fromSlot'], $input['toDay'], $input['toSlot'])
        ) {
            http_response_code(400);
            echo json_encode(['error' => 'Parametri mancanti']);
            break;
        }

        $fromDay  = (string) $input['fromDay'];
        $fromSlot = (string) $input['fromSlot'];
        $toDay    = (string) $input['toDay'];
        $toSlot   = (string) $input['toSlot'];

        $bookings = readJsonFile($bookingsFile, []);
        cleanBookingsArray($bookings);

        $fromKey = $fromDay . '|' . $fromSlot;
        $toKey   = $toDay   . '|' . $toSlot;

        $fromVal = isset($bookings[$fromKey]) ? trim((string)$bookings[$fromKey]) : '';
        $toVal   = isset($bookings[$toKey])   ? trim((string)$bookings[$toKey])   : '';

        if ($toVal === '') {
            unset($bookings[$fromKey]);
        } else {
            $bookings[$fromKey] = $toVal;
        }

        if ($fromVal === '') {
            unset($bookings[$toKey]);
        } else {
            $bookings[$toKey] = $fromVal;
        }

        if (!writeJsonFile($bookingsFile, $bookings)) {
            http_response_code(500);
            echo json_encode(['error' => 'Impossibile salvare lo scambio']);
            break;
        }

        echo json_encode(['ok' => true]);
        break;

    case 'saveColors':
        $inputRaw = file_get_contents('php://input');
        $input    = json_decode($inputRaw, true);

        if (!is_array($input)) {
            http_response_code(400);
            echo json_encode(['error' => 'JSON non valido']);
            break;
        }

        $studentColors = isset($input['studentColors']) && is_array($input['studentColors'])
            ? $input['studentColors']
            : [];
        $dayColors = isset($input['dayColors']) && is_array($input['dayColors'])
            ? $input['dayColors']
            : [];

        $config['studentColors'] = $studentColors;
        $config['dayColors']     = $dayColors;

        if (!writeJsonFile($configFile, $config)) {
            http_response_code(500);
            echo json_encode(['error' => 'Impossibile salvare i colori']);
            break;
        }

        echo json_encode(['ok' => true]);
        break;

    case 'admin_config':
        $inputRaw = file_get_contents('php://input');
        $input    = json_decode($inputRaw, true);

        if (!is_array($input)) {
            http_response_code(400);
            echo json_encode(['error' => 'JSON non valido']);
            break;
        }

        $newStudents = isset($input['students']) && is_array($input['students'])
            ? array_values(array_filter(array_map('strval', $input['students']), 'strlen'))
            : [];
        $newDays = isset($input['days']) && is_array($input['days'])
            ? array_values(array_filter(array_map('strval', $input['days']), 'strlen'))
            : [];
        $newSlots = isset($input['slots']) && is_array($input['slots'])
            ? array_values(array_filter(array_map('strval', $input['slots']), 'strlen'))
            : [];

        $config['students'] = $newStudents;
        $config['days']     = $newDays;
        $config['slots']    = $newSlots;

        $newStudentColors = [];
        foreach ($config['studentColors'] as $name => $color) {
            if (in_array($name, $newStudents, true)) {
                $newStudentColors[$name] = $color;
            }
        }
        $config['studentColors'] = $newStudentColors;

        if (!writeJsonFile($configFile, $config)) {
            http_response_code(500);
            echo json_encode(['error' => 'Impossibile salvare la configurazione']);
            break;
        }

        $bookings = readJsonFile($bookingsFile, []);
        if (!empty($bookings)) {
            $validKeys = [];
            foreach ($newDays as $d) {
                foreach ($newSlots as $s) {
                    $validKeys[$d . '|' . $s] = true;
                }
            }

            foreach ($bookings as $key => $val) {
                if (!isset($validKeys[$key])) {
                    unset($bookings[$key]);
                }
            }

            cleanBookingsArray($bookings);
            writeJsonFile($bookingsFile, $bookings);
        }

        echo json_encode(['ok' => true]);
        break;

    case 'admin_set_password':
        $inputRaw = file_get_contents('php://input');
        $input    = json_decode($inputRaw, true);

        if (!is_array($input) || !isset($input['password'])) {
            http_response_code(400);
            echo json_encode(['error' => 'JSON non valido']);
            break;
        }

        $pwd = trim((string)$input['password']);
        if ($pwd === '') {
            http_response_code(400);
            echo json_encode(['error' => 'Password vuota']);
            break;
        }

        $config['adminPassword'] = $pwd;

        if (!writeJsonFile($configFile, $config)) {
            http_response_code(500);
            echo json_encode(['error' => 'Impossibile salvare la password']);
            break;
        }

        echo json_encode(['ok' => true]);
        break;

    case 'admin_check_password':
        $inputRaw = file_get_contents('php://input');
        $input    = json_decode($inputRaw, true);

        if (!is_array($input) || !isset($input['password'])) {
            http_response_code(400);
            echo json_encode(['error' => 'JSON non valido']);
            break;
        }

        $pwd    = (string)$input['password'];
        $stored = (string)$config['adminPassword'];

        $match = false;
        if (function_exists('hash_equals')) {
            $match = hash_equals($stored, $pwd);
        } else {
            $match = ($stored === $pwd);
        }

        echo json_encode(['ok' => $match]);
        break;

    default:
        http_response_code(400);
        echo json_encode(['error' => 'Azione non riconosciuta']);
        break;
}
