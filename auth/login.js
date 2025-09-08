const express = require('express')
const router = express.Router()
const client = require('../connection/connection')
const response = require('../response/response')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const secretKey = process.env.JWT_SECRET

router.post('/login', (req, res) => {
    const { nama_users, password_users } = req.body;
    const query = 'SELECT * FROM users WHERE nama_users = $1'
    client.query(query, [nama_users], (err, result) => {
        if(err){
            return response (500, err, 'login gagal', res)
        }

        const user = result.rows[0];
        if(!user){
            return response (401, err, 'username tidak ditemukan', res)
        }

        bcrypt.compare(password_users, user.password_users, (err, isMatch) => {
            if(err){
                return response (500, err, 'server error', res)
            }

            if(!isMatch){
                return response (401, err, 'password salah', res)
            }

            const load = { id: user.id, nama_users: user.nama_users };
            const token = jwt.sign(load, secretKey, {expiresIn: '1h'})

            return response (200, {token}, 'login berhasil', res)
        })
    })
})

module.exports = router