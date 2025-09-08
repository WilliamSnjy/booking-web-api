const request = require('supertest')
const app = require('../app')
const client = require('../connection/connection')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')

jest.mock('../connection/connection', () => ({
    query: jest.fn(),
}))

describe('POST /register', () => {
    it('POST users success', async () => {
        client.query
            .mockImplementationOnce((query, params, callback) => {
                callback(null, { rows: [] })
            })
            .mockImplementationOnce((query, params, callback) => {
                callback(null, { rows: [{ id: 1, nama_users: 'William'}]})
            })

            const res = await request(app)
                .post('/auth/register')
                .send({ nama_users: 'William', password_users: '123'})
            
            expect(res.statusCode).toBe(200)
            expect(res.body.payload.message).toBe('registrasi berhasil')
            expect(res.body.payload.data.rows[0].nama_users).toBe('William')
    })

    it('POST users error', async () => {
        client.query
            .mockImplementationOnce((query, params, callback) => {
                callback(null, { rows: [{ nama_users: 'William'}]})
            })

        const res = await request(app)
            .post('/auth/register')
            .send({ nama_users: 'William', password_users: '123'})
        
        expect(res.statusCode).toBe(400)
        expect(res.body.payload.message).toBe('username sudah ada coba yang lain')
    })

    it('Error Hashing Password', async () => {
        jest.spyOn(bcrypt, 'hash').mockImplementationOnce((pw, salt, callback) => {
            callback(new Error('Hash Error'), null)
        })

        client.query.mockImplementationOnce((query, params, callback) => {
            callback(null, { rows: []})
        })

        const res = await request(app)
            .post('/auth/register')
            .send({ nama_users: 'William', password_users: '123' })
        
        expect(res.statusCode).toBe(400)
        expect(res.body.payload.message).toBe('gagal enkripsi password')

        bcrypt.hash.mockRestore()
    })
})

describe('POST /login', () => {
    it('Error query', async () => {
        client.query.mockImplementationOnce((query, params, callback) => {
            callback(new Error('db error'), null)
        })

        const res = await request(app)
            .post('/auth/login')
            .send({ nama_users: 'William', password_users: '123' })
        
        expect(res.statusCode).toBe(500)
        expect(res.body.payload.message).toBe('login gagal')
    })

    it('Error username tidak ditemukan', async () => {
        client.query.mockImplementationOnce((query, params, callback) => {
            callback(null, { rows: [] })
        })

        const res = await request(app)
            .post('/auth/login')
            .send({ nama_users: 'William', password_users: '123'})

        expect(res.statusCode).toBe(401)
        expect(res.body.payload.message).toBe('username tidak ditemukan')
    })

    it('Error password salah', async () => {
        client.query.mockImplementationOnce((query, params, callback) => {
            callback(null, { rows: [{ id: 1, nama_users: 'William', password_users: 'hashpass' }]})
        })

        jest.spyOn(bcrypt, 'compare').mockImplementationOnce((pw, hash, callback) => {
            callback(null, false)
        })

        const res = await request(app)
            .post('/auth/login')
            .send({ nama_users: 'William', password_users: 'wrongpass'})
        
        expect(res.statusCode).toBe(401)
        expect(res.body.payload.message).toBe('password salah')

        bcrypt.compare.mockRestore()
    })

    it('Success login', async () => {
        client.query.mockImplementationOnce((query, params, callback) => {
            callback(null, { rows: [{ id:1, nama_users: 'William', password_users: 'hashpass' }]})
        })

        jest.spyOn(bcrypt, 'compare').mockImplementationOnce((pw, hash, callback) => {
            callback(null, true)
        })

        const res = await request(app)
            .post('/auth/login')
            .send({ nama_users: 'William', password_users: '123'})
        
        expect(res.statusCode).toBe(200)
        expect(res.body.payload.message).toBe('login berhasil')
        expect(res.body.payload.data.token).toBeDefined()

        const decoded = jwt.decode(res.body.payload.data.token)
        expect(decoded.nama_users).toBe('William')

        bcrypt.compare.mockRestore()
    })

    it('Error bcrypt compare', async () => {
        client.query.mockImplementationOnce((query, params, callback) => {
            callback(null, { rows: [{ id: 1, nama_users: 'William', password_users: 'hashpass'}]})
        })

        jest.spyOn(bcrypt, 'compare').mockImplementationOnce((pw, hash, callback) => {
            callback(new Error('bcrypt Error'), null)
        })

        const res = await request(app)
            .post('/auth/login')
            .send({ nama_users: 'William', password_users: '123'})
        
        expect(res.statusCode).toBe(500)
        expect(res.body.payload.message).toBe('server error')

        bcrypt.compare.mockRestore()
    })
})
