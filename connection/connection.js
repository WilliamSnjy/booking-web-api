const { Client } = require('pg')

const client = new Client({
    user: 'postgres',
    password: 'admin123',
    host: 'localhost',
    port: 5432,
    database: 'booking-react'
})

client.connect();

module.exports = client