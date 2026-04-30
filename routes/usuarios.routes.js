const express = require('express');
const { body, param, validationResult } = require('express-validator');
const pool = require('../config/db');
const { verifyToken, verifyAdmin } = require('../middleware/auth.middleware');

const router = express.Router();

// Middleware de autenticación global para todas las rutas de este archivo
router.use(verifyToken);

// Manejador centralizado de errores
const handleError = (res, error) => {
    const isProd = process.env.NODE_ENV === 'production';
    console.error(error);
    res.status(500).json({
        error: isProd ? "Error interno del servidor" : error.message
    });
};

// ─── OBTENER PERFIL DEL USUARIO AUTENTICADO ─────────────────
router.get('/me', async (req, res) => {
    try {
        const conn = await pool.getConnection();
        const rows = await conn.query(
            "SELECT id, nombre, email, rol, genero, status FROM usuarios WHERE id = ?",
            [req.user.id]
        );
        conn.release();

        if (rows.length === 0) return res.status(404).json({ message: "Usuario no encontrado" });
        res.json(rows[0]);
    } catch (error) {
        handleError(res, error);
    }
});

// 🔥 RUTAS DE ADMINISTRADOR 🔥
// Solo administradores pueden acceder a partir de aquí
// Descomenta la siguiente línea si deseas forzar rol 'admin' para estas rutas
// router.use(verifyAdmin); 

// ✅ SOLO USUARIOS ACTIVOS
router.get('/', async (req, res) => {
    try {
        const conn = await pool.getConnection();
        const rows = await conn.query(
            "SELECT id, nombre, email, rol, genero FROM usuarios WHERE status = 1"
        );
        conn.release();
        res.json(rows);
    } catch (error) {
        handleError(res, error);
    }
});

// 🔴 VER USUARIOS INACTIVOS
router.get('/inactivos', async (req, res) => {
    try {
        const conn = await pool.getConnection();
        const rows = await conn.query(
            "SELECT id, nombre, email, rol FROM usuarios WHERE status = 0"
        );
        conn.release();
        res.json(rows);
    } catch (error) {
        handleError(res, error);
    }
});

// 🧠 TODOS LOS USUARIOS (para gráfica)
router.get('/todos', async (req, res) => {
    try {
        const conn = await pool.getConnection();
        const rows = await conn.query(
            "SELECT id, nombre, email, rol, status FROM usuarios"
        );
        conn.release();
        res.json(rows);
    } catch (error) {
        handleError(res, error);
    }
});

// 🔥 DESACTIVAR EN VEZ DE ELIMINAR
router.put('/:id/desactivar', [
    param('id').isInt().withMessage('ID inválido')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    try {
        const { id } = req.params;
        const conn = await pool.getConnection();
        await conn.query("UPDATE usuarios SET status = 0 WHERE id = ?", [id]);
        conn.release();
        res.json({ message: "Usuario desactivado" });
    } catch (error) {
        handleError(res, error);
    }
});

// 🔄 REACTIVAR USUARIO
router.put('/:id/reactivar', [
    param('id').isInt().withMessage('ID inválido')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    try {
        const { id } = req.params;
        const conn = await pool.getConnection();
        await conn.query("UPDATE usuarios SET status = 1 WHERE id = ?", [id]);
        conn.release();
        res.json({ message: "Usuario reactivado" });
    } catch (error) {
        handleError(res, error);
    }
});

// 🔄 CAMBIAR ROL
router.put('/:id/rol', [
    param('id').isInt().withMessage('ID inválido'),
    body('rol').notEmpty().withMessage('El rol es requerido')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    try {
        const { id } = req.params;
        const { rol } = req.body;
        const conn = await pool.getConnection();
        await conn.query("UPDATE usuarios SET rol = ? WHERE id = ?", [rol, id]);
        conn.release();
        res.json({ message: "Rol actualizado" });
    } catch (error) {
        handleError(res, error);
    }
});

module.exports = router;
