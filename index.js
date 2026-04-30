const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
require('dotenv').config();

const pool = require('./config/db'); // Esto forzará que intente la conexión de prueba

const app = express();

// ─── SEGURIDAD BÁSICA HTTP ──────────────────────────────────
app.use(helmet());

// ─── CONFIGURACIÓN DE CORS SEGURO ───────────────────────────
const allowedOrigins = process.env.ALLOWED_ORIGINS 
    ? process.env.ALLOWED_ORIGINS.split(',') 
    : [];

app.use(cors({
    origin: (origin, callback) => {
        // Permitir solicitudes sin origen (como Postman o curl) o si están en la lista permitida
        if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
            callback(null, true);
        } else {
            callback(new Error('Bloqueado por CORS'));
        }
    },
    credentials: true
}));

app.use(express.json());

// ─── IMPORTAR RUTAS ─────────────────────────────────────────
const authRoutes = require('./routes/auth.routes');
const usuariosRoutes = require('./routes/usuarios.routes');

// ─── ENDPOINTS ──────────────────────────────────────────────
app.get('/', async (req, res) => {
    try {
        const conn = await pool.getConnection();
        await conn.query("SELECT 1");
        conn.release();
        res.send('✅ Conectado a MariaDB correctamente - Backend API Activo');
    } catch (error) {
        console.error("Error en healthcheck:", error);
        res.status(500).send('❌ Error conectando a la base de datos');
    }
});

// Rutas de autenticación (Login, Registro, Reset Password)
app.use('/', authRoutes);

// Rutas de usuarios (Protegidas con JWT internamente)
app.use('/usuarios', usuariosRoutes);

// Manejador de rutas no encontradas (404)
app.use((req, res) => {
    res.status(404).json({ message: "Ruta no encontrada" });
});

// ─── INICIAR SERVIDOR ───────────────────────────────────────
const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 Servidor corriendo en el puerto ${PORT}`);
    console.log(`🌍 Modo: ${process.env.NODE_ENV || 'development'}`);
});