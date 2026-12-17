<?php
class Database
{
    private static ?PDO $instance = null;
    private static bool $tried = false;

    public static function getConnection(array $dbConfig): ?PDO
    {
        if (self::$tried) return self::$instance;
        self::$tried = true;
        $host = trim((string)($dbConfig['host'] ?? '')); $port = (int)($dbConfig['port'] ?? 3306);
        $name = trim((string)($dbConfig['name'] ?? '')); $user = trim((string)($dbConfig['user'] ?? ''));
        $pass = (string)($dbConfig['pass'] ?? ''); $charset = (string)($dbConfig['charset'] ?? 'utf8mb4');
        if ($host === '' || $name === '' || $user === '') return null;
        try {
            self::$instance = new PDO("mysql:host={$host};port={$port};dbname={$name};charset={$charset}", $user, $pass, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false, PDO::ATTR_TIMEOUT => 4,
            ]);
        } catch (PDOException $e) { self::$instance = null; }
        return self::$instance;
    }
}
