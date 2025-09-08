const request = require('supertest')
const app = require('../app')
const client = require('../connection/connection')
const jwt = require('jsonwebtoken')
const secretKey = process.env.JWT_SECRET

jest.mock('../connection/connection', () => ({
    query: jest.fn(),
}))

describe('GET /jadwal', () => {
    it('GET Jadwal Booking', async() => {
        const dummyUser = {id: 1, nama_users: 'William'};
        const token = jwt.sign(dummyUser, secretKey, {expiresIn: '1h'});

        client.query.mockImplementation((query, callback) => {
            callback(null, { rows: [
                {nama_booking: 'William', no_hp: '081383680980', tanggal_booking: '2025-09-01', jam_mulai: '10:00', jam_selesai: '11:00'}
            ]});
        });

        const res = await request(app)
            .get('/data/jadwal')
            .set('Authorization', `Bearer ${token}`);


        expect(res.statusCode).toBe(200);
        expect(res.body.payload.message).toBe('berhasil mengambil data')
        expect(res.body.payload.data.rows[0].nama_booking).toBe('William')
    })

    it('Error Jadwal Booking', async() => {
        const dummyUser = {id: 1, nama_users: 'William'};
        const token = jwt.sign(dummyUser, secretKey, {expiresIn: '1h'});

        client.query.mockImplementation((query, callback) => {
            callback(new Error('DB Error'), null)
        });

        const res = await request(app)
            .get('/data/jadwal')
            .set('Authorization', `Bearer ${token}`);

        expect(res.statusCode).toBe(400)
        expect(res.body.payload.message).toBe('gagal mengambil data')
    })
})

describe('GET /booking', () => {
    it('Booking Berhasil', async () => {
        const dummyUser = {id: 1, nama_users: 'William'};
        const token = jwt.sign(dummyUser, secretKey, {expiresIn: '1h'});

        client.query
            .mockImplementationOnce((query, params, callback) => {
                callback(null, {rowCount : 1})
            })
            .mockImplementationOnce((query, params, callback) => {
                callback(null , {
                    rowCount: 1,
                    rows: [
                        {id: 1, tanggal_booking: '2025-09-01', jam_mulai: '09:00', jam_selesai: '10:00', is_taken: false}
                    ]
                })
            })
        const res = await request(app)
            .get('/data/booking?tanggal_booking=2025-09-01')
            .set('Authorization', `Bearer ${token}`)

        expect(res.statusCode).toBe(200)
        expect(res.body.payload.message).toBe('Berhasil mengambil data')
        expect(res.body.payload.data.rows[0].tanggal_booking).toBe('2025-09-01')
    })

    it('Error data sudah di booking', async () => {
        const dummyUser = {id: 1, nama_users: 'William'};
        const token = jwt.sign(dummyUser, secretKey, {expiresIn: '1h'});

        client.query
            .mockImplementationOnce((query, params, callback) => {
                callback(new Error('Insert Error'), null)
            })

        const res = await request(app)
            .get('/data/booking?tanggal_booking=2025-09-01')
            .set('Authorization', `Bearer ${token}`)

        expect(res.statusCode).toBe(400)
        expect(res.body.payload.message).toBe('invalid error')
    })

    it('Error select booking', async () => {
        const dummyUser = {id: 1, nama_users: 'William'};
        const token = jwt.sign(dummyUser, secretKey, {expiresIn: '1h'});

        client.query
            .mockImplementationOnce((query, params, callback) => {
                callback(null, { rowCount : 1 })
            })
            .mockImplementationOnce((query, params, callback) => {
                callback(new Error('Select Error'), null)
            })

        const res = await request(app)
            .get('/data/booking?tanggal_booking=2025-09-01')
            .set('Authorization', `Bearer ${token}`)
        
        expect(res.statusCode).toBe(400)
        expect(res.body.payload.message).toBe('gagal mengambil data')

    })
})

describe('GET /jadwal/user', () => {
    it('GET Jadwal User', async () => {
        const dummyUser = {id: 1, nama_users: 'William'};
        const token = jwt.sign(dummyUser, secretKey, {expiresIn: '1h'});

        client.query
            .mockImplementationOnce((query, params, callback) => {
                callback(null, { rows: [
                    {nama_booking: 'William', no_hp: '081383680980', tanggal_booking: '2025-09-01', jam_mulai: '09:00', jam_selesai: '10:00'}
                ]})
            })
        
        const res = await request(app)
            .get('/data/jadwal/user')
            .set('Authorization', `Bearer ${token}`)
        
        expect(res.statusCode).toBe(200)
        expect(res.body.payload.message).toBe('berhasil mendapatkan data')
        expect(res.body.payload.data.rows[0].nama_booking).toBe('William')
    })

    it('Error Jadwal User', async() => {
        const dummyUser = {id: 1, nama_users: 'William'};
        const token = jwt.sign(dummyUser, secretKey, {expiresIn: '1h'});

        client.query.mockImplementation((query, params, callback) => {
            callback(new Error('DB Error'), null)
        });

        const res = await request(app)
            .get('/data/jadwal/user')
            .set('Authorization', `Bearer ${token}`);

        expect(res.statusCode).toBe(400)
        expect(res.body.payload.message).toBe('gagal mencari data')
    })
})

describe('POST /add', () => {
    it('Cek Jadwal', async () => {
        const dummyUser = {id: 1, nama_users: 'William'};
        const token = jwt.sign(dummyUser, secretKey, {expiresIn: '1h'});

        client.query
            .mockImplementationOnce((query, params, callback) => {
                callback(null, { rows: [{ is_taken: false }]})
            })
            .mockImplementationOnce((query, params, callback) => {
                callback(null, { rows: [{ jadwal_id: 1, nama_booking: 'William', no_hp: '081383680980'}]})
            })
            .mockImplementationOnce((query, params, callback) => {
                callback(null, { rowCount : 1})
            })
            .mockImplementationOnce((query, params, callback) => {
                callback(null, { rowCount : 1})
            })
        
        const res = await request(app)
            .post('/data/add')
            .send({
                jadwal_id : 1,
                nama_booking: 'William',
                no_hp: '081383680980'
            })
            .set('Authorization', `Bearer ${token}`);
        
        expect(res.statusCode).toBe(200)
        expect(res.body.payload.message).toBe('Data berhasil di booking!')
    })

    it('Error Cek Jadwal', async () => {
        const dummyUser = {id: 1, nama_users: 'William'};
        const token = jwt.sign(dummyUser, secretKey, {expiresIn: '1h'});

        client.query.mockImplementationOnce((query, params, callback) => {
            callback(null, { rows: [{ is_taken: true }]})
        })

        const res = await request(app)
            .post('/data/add')
            .send({
                jadwal_id : 1,
                nama_booking: 'William',
                no_hp: '081383680980'
            })
            .set('Authorization', `Bearer ${token}`);
        
        expect(res.statusCode).toBe(400)
        expect(res.body.payload.message).toBe('Jadwal sudah terisi')
    })
})

describe('PUT /edit/:id', () => {
    it('Cek data jadwal', async () => {
        const dummyUser = {id: 1, nama_users: 'William'};
        const token = jwt.sign(dummyUser, secretKey, {expiresIn: '1h'});
        
        client.query
            .mockImplementationOnce((query, params, callback) => {
                callback(null, { rows: [{ jadwal_id: 1 }]})
            })
            .mockImplementationOnce((query, params, callback) => {
                callback(null, { rows: [{ is_taken: false }]})
            })
            .mockImplementationOnce((query, params, callback) => {
                callback(null, { rows: [{ jadwal_id: 1, nama_booking: 'William', no_hp: '081383680980' }]})
            })
            .mockImplementationOnce((query, params, callback) => {
                callback(null, { rowCount: 1})
            })

        const res = await request(app)
            .put('/data/edit/:id')
            .send({
                jadwal_id : 1,
                nama_booking: 'William',
                no_hp: '081383680980'
            })
            .set('Authorization', `Bearer ${token}`);
        
        expect(res.statusCode).toBe(200)
        expect(res.body.payload.message).toBe('update berhasil!')
    })

    it('Error data jadwal', async () => {
        const dummyUser = {id: 1, nama_users: 'William'};
        const token = jwt.sign(dummyUser, secretKey, {expiresIn: '1h'});

        client.query.mockImplementationOnce((query, params, callback) => {
            callback(new Error ('DB Error'), null)
        })

        const res = await request(app)
            .put('/data/edit/:id')
            .send({
                jadwal_id : 1,
                nama_booking: 'William',
                no_hp: '081383680980'
            })
            .set('Authorization', `Bearer ${token}`);
        
        expect(res.statusCode).toBe(400)
        expect(res.body.payload.message).toBe('gagal mencari jadwal data')
    })
})