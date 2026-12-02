const express = require("express");
const mysql = require("mysql2");

const app = express();

app.use(express.static(__dirname + "/public"));

app.set("view engine", "ejs");
app.set("views", __dirname + "/views");

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// CONEXIÓN MYSQL

const conexion = mysql.createPool({
    host: process.env.MYSQLHOST || "localhost",
    port: process.env.MYSQLPORT || 3306,
    database: process.env.MYSQLDATABASE || "railway",
    user: process.env.MYSQLUSER || "root",
    password: process.env.MYSQLPASSWORD || ""
});

// MENSAJES

function volver(res, mensaje, destino) {
    res.send(`
        <script>
            alert(${JSON.stringify(mensaje)});
            window.location.href=${JSON.stringify(destino || "/alumnos")};
        </script>
    `);
}

// VALIDACIONES

function validarAlumno({ dni, nombres, correo, celular }) {

    if (!/^\d{8}$/.test(dni)) {
        return "El DNI debe tener 8 dígitos";
    }

    if (!nombres) {
        return "Ingresa los nombres";
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
        return "El correo no es válido";
    }

    if (!/^\d{9}$/.test(celular)) {
        return "El celular debe tener 9 dígitos";
    }

    return null;
}

function datosAlumno(body) {
    return {
        dni: String(body.dni || "").trim(),
        nombres: String(body.nombres || "").trim(),
        correo: String(body.correo || "").trim(),
        celular: String(body.celular || "").trim()
    };
}

// ================= INICIO =================

app.get("/", function (req, res) {
    res.sendFile(__dirname + "/public/index.html");
});

// ================= CONTACTO =================

app.post("/contacto", function (req, res) {

    const { nombres, direction, correo, comentarios } = req.body;

    const sql = `
        INSERT INTO contacto
        (nombres, direccion, correo, comentarios)
        VALUES (?, ?, ?, ?)
    `;

    conexion.query(
        sql,
        [nombres, direction, correo, comentarios],
        function (error) {

            if (error) {
                console.error(error);
                return volver(res, "Problemas al enviar");
            }

            volver(res, "Datos enviados correctamente", "/");
        }
    );

});

// ================= LOGIN =================

app.post("/login", function (req, res) {

    const { usuario, password } = req.body;

    const sql = `
        SELECT id
        FROM usuarios
        WHERE usuario = ?
        AND password = SHA2(?, 256)
    `;

    conexion.query(
        sql,
        [usuario, password],
        function (error, resultados) {

            if (error) {
                console.error(error);
                return volver(res, "Problemas al conectar", "/login.html");
            }

            if (resultados.length === 1) {
                return res.redirect("/pagina.html");
            }

            volver(res, "Usuario incorrecto", "/login.html");
        }
    );

});

// =================================================
// CRUD ALUMNOS
// =================================================

// LISTAR

app.get("/alumnos", function (req, res) {

    conexion.query(
        "SELECT * FROM alumnos ORDER BY id DESC",
        function (error, resultados) {

            if (error) {
                console.error(error);
                return res.status(500).send("Error al listar alumnos");
            }

            res.render("alumnos", {
                alumnos: resultados
            });
        }
    );

});

// REGISTRAR

app.post("/valores", function (req, res) {

    const alumno = datosAlumno(req.body);

    const error = validarAlumno(alumno);

    if (error) {
        return volver(res, error);
    }

    const sql = `
        INSERT INTO alumnos
        (dni, nombres, correo, celular)
        VALUES (?, ?, ?, ?)
    `;

    conexion.query(
        sql,
        [
            alumno.dni,
            alumno.nombres,
            alumno.correo,
            alumno.celular
        ],
        function (err) {

            if (err) {

                if (err.code === "ER_DUP_ENTRY") {
                    return volver(res, "Ese DNI ya está registrado");
                }

                console.error(err);
                return volver(res, "Problemas al registrar");
            }

            volver(res, "Alumno registrado correctamente");
        }
    );

});

// ACTUALIZAR

app.post("/actualizar/:id", function (req, res) {

    const id = req.params.id;

    const alumno = datosAlumno(req.body);

    const error = validarAlumno(alumno);

    if (error) {
        return volver(res, error);
    }

    const sql = `
        UPDATE alumnos
        SET dni = ?,
            nombres = ?,
            correo = ?,
            celular = ?
        WHERE id = ?
    `;

    conexion.query(
        sql,
        [
            alumno.dni,
            alumno.nombres,
            alumno.correo,
            alumno.celular,
            id
        ],
        function (err) {

            if (err) {

                if (err.code === "ER_DUP_ENTRY") {
                    return volver(
                        res,
                        "Ese DNI ya pertenece a otro alumno"
                    );
                }

                console.error(err);
                return volver(res, "Problemas al actualizar");
            }

            volver(res, "Alumno actualizado correctamente");
        }
    );

});

// ELIMINAR

app.post("/eliminar/:id", function (req, res) {

    conexion.query(
        "DELETE FROM alumnos WHERE id = ?",
        [req.params.id],
        function (error) {

            if (error) {
                console.error(error);
                return volver(res, "Problemas al eliminar");
            }

            volver(res, "Alumno eliminado correctamente");
        }
    );

});

// PUERTO

const PUERTO = process.env.PORT || 3000;

app.listen(PUERTO, function () {
    console.log("Servidor ejecutándose en puerto " + PUERTO);
});
