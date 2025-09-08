const express = require('express')
const client = require('../connection/connection')
const response = require('../response/response')
const router = express.Router()
const midtransClient = require('midtrans-client')

const snap = new midtransClient.Snap({
    isProduction: false,
    serverKey: process.env.SERVER_KEY,
    clientKey: process.env.CLIENT_KEY
})

router.get('/users', (req, res) => {
    const users_id = req.user.id
    const query = 'SELECT * FROM users WHERE id = $1'
    client.query(query, [users_id], (err, result) => {
        if(err){
            return response (400, err, 'gagal mengambil data users', res)
        }
        return response (200, result, 'berhasil mengambil data users', res)
    })
})

router.get('/booking', (req, res) => {
    const { tanggal_booking } = req.query
    const query = 
    `
    INSERT INTO jadwal_booking (tanggal_booking, jam_mulai, jam_selesai, is_taken)
    SELECT $1, jam_mulai, jam_selesai, false
    FROM jam_booking
    WHERE NOT EXISTS (
        SELECT 1 FROM jadwal_booking WHERE tanggal_booking = $1
    )
    `
    client.query(query, [tanggal_booking], (err, result) => {
        if(err){
            return response (400, err, 'invalid error', res)
        }
        
        const getQuery = 'SELECT * FROM jadwal_booking WHERE tanggal_booking = $1 AND is_taken = false ORDER BY jam_mulai'
        client.query(getQuery, [tanggal_booking], (err, getResult) => {
            if(err){
                return response (400, err, 'gagal mengambil data', res)
            }
            if(getResult.rowCount === 0){
                return response (204, null, 'data sudah terambil', res)
            }
            return response (200, getResult, 'Berhasil mengambil data', res)
        })
    })
})

router.get('/jadwal/user', (req, res) => {
    const users_id = req.user.id
    const query = 
    `
        SELECT booking.nama_booking, booking.no_hp, jadwal_booking.tanggal_booking, jadwal_booking.jam_mulai, jadwal_booking.jam_selesai, booking.id, booking.status_payment
        FROM booking
        RIGHT JOIN jadwal_booking ON booking.jadwal_id = jadwaL_booking.id
        WHERE users_id = $1 AND status_payment = 'success'
        ORDER BY tanggal_booking DESC
    `
    client.query(query, [users_id], (err, result) => {
        if(err){
            return response (400, err, 'gagal mencari data', res)
        }
        return response (200, result, 'berhasil mendapatkan data', res)
    })
})

router.post('/add', (req, res) => {
    const { jadwal_id, nama_booking, no_hp } = req.body
    const users_id  = req.user.id
    const checkJadwal = 'SELECT is_taken, price FROM jadwal_booking WHERE id = $1'
    client.query(checkJadwal, [jadwal_id], (err, checkResult) => {
        if(err){
            return response (400, err, 'Gagal mengecek jadwal', res)
        }

        const price = checkResult.rows[0].price

        const insertBooking = 'INSERT INTO booking (jadwal_id ,nama_booking, no_hp, users_id) VALUES ($1, $2, $3, $4) RETURNING *'
        const values = [jadwal_id, nama_booking, no_hp, users_id]
        client.query(insertBooking, values, (err, insertResult) => {
            if(err){
                return response (400, err, 'gagal memasukan data booking', res)
            }

            const booking = insertResult.rows[0]
            
            const updateBooking = 'UPDATE jadwal_booking SET is_taken = true where id = $1'
            client.query(updateBooking, [jadwal_id], (err, updateResult) => {
                if(err){
                    return response (400, err, 'gagal mengupdate slot', res)
                }
                
                const order_id = `BOOK-${booking.id}-${Date.now()}`

                const parameter = {
                    transaction_details: {
                        order_id: order_id,
                        gross_amount: price
                    },
                    customer_details: {
                        first_name: nama_booking,
                        phone: no_hp
                    },
                    callbacks: {
                        finish: 'http://localhost:5173/booking/user'
                    }
                }

                snap.createTransaction(parameter)
                    .then((snapResponse) => {
                        const insertPayment = 'INSERT INTO payment (booking_id, order_id, amount, status) VALUES ($1, $2, $3, $4)'
                        client.query(insertPayment, [booking.id, order_id, price, 'pending'], (err) => {
                            if(err){
                                return response (400, err, 'Gagal menyimpan data pembayaran', res)
                            }
                            return response (200, {snapToken: snapResponse.token ,booking_id: booking.id, SnapUrl: snapResponse.redirect_url}, 'Booking berhasil, lanjutkan ke pembayaran', res)
                        })
                    })
                    .catch((err) => {
                        return response (500, err, 'Gagal membuat transaksi pembayaran', res)
                    })
            })
        })
    })
})



router.put('/edit/:id', (req, res) => {
    const { id } = req.params
    const { jadwal_id, nama_booking, no_hp } = req.body
    const checkJadwalLama = 'SELECT jadwal_id FROM booking WHERE id = $1'
    client.query(checkJadwalLama, [id], (err, checkResult) => {
        if(err){
            return response (400, err, 'gagal mencari jadwal data', res)
        }
        if (checkResult.rows.length === 0) {
            return response(404, null, 'Booking tidak ditemukan', res)
        }

        const old_jadwal_id = checkResult.rows[0].jadwal_id
        const updateOldJadwal = 'UPDATE jadwal_booking SET is_taken = false WHERE id = $1'
        client.query(updateOldJadwal, [old_jadwal_id], (err, updateOldResult) => {
            if(err){
                return response (400, err, 'gagal mengubah jadwal data yang lama', res)
            }

            const query = 'UPDATE booking SET jadwal_id = $1, nama_booking = $2, no_hp = $3 WHERE id = $4'
            client.query(query, [jadwal_id, nama_booking, no_hp, id], (err, result) => {
                if(err){
                    return response (400, err, 'gagal mengedit data', res)
                }
                const updateQuery = 'UPDATE jadwal_booking SET is_taken = true WHERE id = $1'
                client.query(updateQuery, [jadwal_id], (err, updateResult) => {
                    if(err){
                        return response (400, err, 'gagal mengupdate jadwal data', res)
                    }
                    return response (200, updateResult, 'update berhasil!', res)
                })
            })
        })
    })
})

module.exports = router