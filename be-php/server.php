<?php
// =========================================================
// server.php — Entrypoint Server Native PHP (Pengganti server.js)
// Cara menjalankan dari folder PROYEK:
//   php -d extension=mysqli -S localhost:5000 be-php/server.php
//
// Melayani:
//   1. REST API (/api/*)                         -> be-php/api.php (MySQL Native)
//   2. Halaman CRUD (/be-php/* atau /login.php)  -> folder be-php/
//   3. Halaman Frontend (/*)                     -> folder fe/
// =========================================================

$uri_path = rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));

// 1. Jika mengakses /api/* -> arahkan ke be-php/api.php
if (strpos($uri_path, '/api/') === 0 || $uri_path === '/api') {
    $_GET['endpoint'] = substr($uri_path, 4) ?: '/';
    require __DIR__ . '/api.php';
    return true;
}

// 2. Jika mengakses /be-php/* ATAU langsung file di dalam be-php (misal /login.php, /admin/*, dll.)
$rel_php = null;
if (strpos($uri_path, '/be-php') === 0) {
    $rel_php = substr($uri_path, 7) ?: '/index.php';
} elseif (file_exists(__DIR__ . $uri_path) && $uri_path !== '/') {
    $rel_php = $uri_path;
}

if ($rel_php !== null) {
    $target = __DIR__ . $rel_php;
    if (is_dir($target)) {
        $target = rtrim($target, '/') . '/index.php';
    }
    if (file_exists($target) && is_file($target)) {
        if (pathinfo($target, PATHINFO_EXTENSION) === 'php') {
            chdir(dirname($target));
            require $target;
            return true;
        }
        $ext = strtolower(pathinfo($target, PATHINFO_EXTENSION));
        $mime_map = [
            'css'  => 'text/css; charset=utf-8',
            'js'   => 'application/javascript; charset=utf-8',
            'png'  => 'image/png',
            'jpg'  => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'webp' => 'image/webp',
            'pdf'  => 'application/pdf'
        ];
        header("Content-Type: " . ($mime_map[$ext] ?? 'application/octet-stream'));
        readfile($target);
        return true;
    }
}

// 3. Layani file upload gambar produk (/storage/uploads/*)
if (strpos($uri_path, '/storage/uploads/') === 0) {
    $upload_file = realpath(__DIR__ . '/..') . $uri_path;
    if (file_exists($upload_file) && is_file($upload_file)) {
        $ext = strtolower(pathinfo($upload_file, PATHINFO_EXTENSION));
        $mime_up = [
            'png'  => 'image/png',
            'jpg'  => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'webp' => 'image/webp',
            'gif'  => 'image/gif',
        ];
        header('Content-Type: ' . ($mime_up[$ext] ?? 'application/octet-stream'));
        readfile($upload_file);
        return true;
    }
}

// 4. Redirect root '/' ke halaman beranda FE
if ($uri_path === '/' || $uri_path === '') {
    $uri_path = '/halaman-utama/beranda/index.html';
}

// 4. Layani file statis Frontend dari ../fe
$fe_dir  = realpath(__DIR__ . '/../fe');
$fe_file = $fe_dir . $uri_path;

if (file_exists($fe_file) && is_dir($fe_file)) {
    $fe_file = rtrim($fe_file, '/') . '/index.html';
}

if (file_exists($fe_file) && is_file($fe_file)) {
    $ext        = strtolower(pathinfo($fe_file, PATHINFO_EXTENSION));
    $mime_types = [
        'html' => 'text/html; charset=utf-8',
        'css'  => 'text/css; charset=utf-8',
        'js'   => 'application/javascript; charset=utf-8',
        'json' => 'application/json; charset=utf-8',
        'png'  => 'image/png',
        'jpg'  => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'svg'  => 'image/svg+xml',
        'ico'  => 'image/x-icon'
    ];
    header('Content-Type: ' . ($mime_types[$ext] ?? 'application/octet-stream'));
    readfile($fe_file);
    return true;
}

http_response_code(404);
echo "404 - Halaman tidak ditemukan";
return true;
