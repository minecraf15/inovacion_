const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const pool = require('../config/db');

const router = express.Router();

// Manejador centralizado de errores para no exponer detalles en producción
const handleError = (res, error) => {
    const isProd = process.env.NODE_ENV === 'production';
    console.error(error);
    res.status(500).json({
        error: isProd ? "Error interno del servidor" : error.message
    });
};

// ─── REGISTRO ───────────────────────────────────────────────
router.post('/register', [
    body('email').isEmail().withMessage('Debe ser un email válido').normalizeEmail(),
    body('password').isLength({ min: 6 }).withMessage('La contraseña debe tener al menos 6 caracteres'),
    body('nombre').notEmpty().withMessage('El nombre es requerido').trim(),
    body('genero').isIn(['masculino', 'femenino', 'otro']).withMessage('Género no válido')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { nombre, email, password, genero } = req.body;

    try {
        // Verificar si el correo ya existe
        const conn = await pool.getConnection();
        const existingUsers = await conn.query("SELECT id FROM usuarios WHERE email = ?", [email]);
        
        if (existingUsers.length > 0) {
            conn.release();
            return res.status(400).json({ message: "El correo ya está registrado" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await conn.query(
            "INSERT INTO usuarios (nombre, email, password, genero, status, rol) VALUES (?, ?, ?, ?, 1, 'user')",
            [nombre, email, hashedPassword, genero]
        );
        conn.release();

        res.status(201).json({ message: "Usuario registrado correctamente" });

    } catch (error) {
        handleError(res, error);
    }
});

// ─── LOGIN ──────────────────────────────────────────────────
router.post('/login', [
    body('email').isEmail().withMessage('Email inválido').normalizeEmail(),
    body('password').notEmpty().withMessage('La contraseña es requerida')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    try {
        const conn = await pool.getConnection();

        const rows = await conn.query(
            "SELECT * FROM usuarios WHERE email = ?",
            [email]
        );

        conn.release();

        if (rows.length === 0) {
            return res.status(401).json({ message: "Credenciales incorrectas" });
        }

        const user = rows[0];

        // 🔒 VALIDAR SI ESTÁ INACTIVO
        if (user.status === 0) {
            return res.status(403).json({ message: "Usuario desactivado. Contacta al soporte." });
        }

        const passwordMatch = await bcrypt.compare(password, user.password);

        if (!passwordMatch) {
            return res.status(401).json({ message: "Credenciales incorrectas" });
        }

        // GENERAR TOKEN
        const token = jwt.sign(
            { id: user.id, rol: user.rol, email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
        );

        res.json({
            message: "Login exitoso",
            token,
            user: {
                nombre: user.nombre,
                rol: user.rol,
                genero: user.genero
            }
        });

    } catch (error) {
        handleError(res, error);
    }
});

// ─── RESET PASSWORD (Mejorado con validación, aunque idealmente requeriría token/OTP)
router.post('/reset-password', [
    body('email').isEmail().normalizeEmail(),
    body('newPassword').isLength({ min: 6 }).withMessage('La contraseña debe tener al menos 6 caracteres')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { email, newPassword } = req.body;

    try {
        const conn = await pool.getConnection();

        const rows = await conn.query(
            "SELECT * FROM usuarios WHERE email = ?",
            [email]
        );

        if (rows.length === 0) {
            conn.release();
            return res.status(404).json({ message: "Si el correo existe, la contraseña será actualizada." }); // Mensaje ambiguo por seguridad
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        await conn.query(
            "UPDATE usuarios SET password = ? WHERE email = ?",
            [hashedPassword, email]
        );

        conn.release();

        res.json({ message: "Contraseña actualizada correctamente" });

    } catch (error) {
        handleError(res, error);
    }
});

module.exports = router;
