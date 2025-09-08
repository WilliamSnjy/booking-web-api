const express = require('express')
const router = express.Router()
const client = require('../connection/connection')
const response = require('../response/response')
const bcrypt = require('bcrypt')
const saltRounds = 12;

router.post('/register', (req, res) => {
    const { nama_users, password_users} = req.body;
    const checkUsername = 'SELECT nama_users FROM users WHERE nama_users = $1'
    client.query(checkUsername, [nama_users], (err, checkResult) => {
        if(checkResult.rows.length > 0){
            return response (400, checkResult, 'username sudah ada coba yang lain', res)
        }

        bcrypt.hash(password_users, saltRounds, (err, hash) => {
            if(err){
                return response (400, err, 'gagal enkripsi password', res)
            }

            const query = 'INSERT INTO users (nama_users, password_users) VALUES ($1, $2) RETURNING *'
            client.query(query, [nama_users, hash], (err, result) => {
                if(err){
                    return response (400, err, 'registrasi gagal', res)
                }
                return response (200, result, 'registrasi berhasil', res)
            })
        })
    })
})

module.exports = router;