<?php
// export_pdf.php
// Genera un PDF A3 orizzontale con il tabellone, una pagina, bianco e nero.

@error_reporting(EALL);
@ini_set('display_errors', '1');

$baseDir = __DIR__;

// libreria in brescia/fpdf
$fpdfDir  = $baseDir . '/fpdf';
$fpdfPath = $fpdfDir . '/fpdf.php';

// se usi i font extra di FPDF
define('FPDF_FONTPATH', $fpdfDir . '/font/');

if (!file_exists($fpdfPath)) {
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Errore: fpdf.php non trovato in ' . $fpdfPath;
    exit;
}

require_once $fpdfPath;

// scegliamo il file di configurazione: prima data.json, poi config.json
$configFile = null;
if (file_exists($baseDir . '/data.json')) {
    $configFile = $baseDir . '/data.json';
} elseif (file_exists($baseDir . '/config.json')) {
    $configFile = $baseDir . '/config.json';
}

if ($configFile === null) {
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Errore: nessun file data.json o config.json trovato nella cartella: ' . $baseDir;
    exit;
}

$jsonRaw = file_get_contents($configFile);
$config  = json_decode($jsonRaw, true);

if (!is_array($config)) {
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Errore: impossibile decodificare ' . basename($configFile) . "\n"
       . 'Contenuto grezzo (prime 200 battute): ' . substr($jsonRaw, 0, 200);
    exit;
}

if (!isset($config['days']) || !isset($config['slots'])) {
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Errore: nel file ' . basename($configFile) . ' non trovo le chiavi days e slots.' . "\n"
       . 'Chiavi presenti: ' . implode(', ', array_keys($config));
    exit;
}

$days  = is_array($config['days'])  ? $config['days']  : [];
$slots = is_array($config['slots']) ? $config['slots'] : [];

if (!$days || !$slots) {
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Errore: days o slots sono vuoti o non sono array nel file ' . basename($configFile);
    exit;
}

// prenotazioni: prima bookings dentro al json, altrimenti bookings.json
$bookings = [];
if (isset($config['bookings']) && is_array($config['bookings'])) {
    $bookings = $config['bookings'];
} elseif (file_exists($baseDir . '/bookings.json')) {
    $b = json_decode(file_get_contents($baseDir . '/bookings.json'), true);
    if (is_array($b)) {
        $bookings = $b;
    }
}

// conversione testo per FPDF, nome diverso per evitare conflitti
function _pdf_text($text) {
    if ($text === null) {
        return '';
    }
    if (function_exists('iconv')) {
        $converted = @iconv('UTF-8', 'ISO-8859-1//TRANSLIT', $text);
        if ($converted !== false) {
            return $converted;
        }
    }
    return utf8_decode($text);
}

// parametri margini manuali (mm)
$leftMargin   = 10;
$rightMargin  = 10;
$topMargin    = 10;

// creiamo il PDF A3 orizzontale
$pdf = new FPDF('L', 'mm', 'A3');
$pdf->SetMargins($leftMargin, $topMargin, $rightMargin);
$pdf->AddPage();

// titolo
$pdf->SetFont('Arial', 'B', 14);
$pdf->Cell(0, 10, _pdf_text('Tabellone prenotazioni Brescia'), 0, 1, 'C');
$pdf->Ln(2);

// calcolo larghezze colonne
$usableWidth   = $pdf->GetPageWidth() - $leftMargin - $rightMargin;
$firstColWidth = 40; // colonna giorno
$slotCount     = max(1, count($slots));
$slotWidth     = ($usableWidth - $firstColWidth) / $slotCount;
$rowHeight     = 7;

// header orari
$pdf->SetFont('Arial', 'B', 8);
$pdf->SetFillColor(230, 230, 230);
$pdf->Cell($firstColWidth, $rowHeight, _pdf_text('Giorno'), 1, 0, 'L', true);
foreach ($slots as $slot) {
    $pdf->Cell($slotWidth, $rowHeight, _pdf_text($slot), 1, 0, 'C', true);
}
$pdf->Ln();

// righe tabellone
$pdf->SetFont('Arial', '', 7);

foreach ($days as $index => $day) {
    // alterna grigio chiaro per leggibilità in b/n
    if ($index % 2 === 0) {
        $pdf->SetFillColor(245, 245, 245);
    } else {
        $pdf->SetFillColor(255, 255, 255);
    }

    $pdf->Cell($firstColWidth, $rowHeight, _pdf_text($day), 1, 0, 'L', true);

    foreach ($slots as $slot) {
        $key = $day . '|' . $slot;
        $val = isset($bookings[$key]) ? $bookings[$key] : '';
        $pdf->Cell($slotWidth, $rowHeight, _pdf_text($val), 1, 0, 'C', true);
    }
    $pdf->Ln();
}

// intestazioni e output
header('Content-Type: application/pdf');
header('Content-Disposition: attachment; filename="tabellone_brescia.pdf"');

$pdf->Output('I');
exit;
