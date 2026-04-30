const jwt = require('jsonwebtoken');

const verifyToken = (req, res, next) => {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Acceso denegado: Token no proporcionado o formato incorrecto' });
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({ message: 'Acceso denegado: Token inválido o expirado' });
    }
};

const verifyAdmin = (req, res, next) => {
    // Asumiendo que el payload del token tiene una propiedad 'rol'
    // y que los administradores tienen el rol 'admin' (puedes ajustar esto según tu lógica)
    if (req.user && req.user.rol === 'admin') {
        next();
    } else {
        return res.status(403).json({ message: 'Acceso denegado: Se requieren permisos de administrador' });
    }
};

module.exports = {
    verifyToken,
    verifyAdmin
};
