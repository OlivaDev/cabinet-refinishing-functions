const { onDocumentCreated } = require("firebase-functions/firestore");
const admin = require("firebase-admin");
const https = require("https");
const { Timestamp } = require("firebase-admin/firestore");
const { onRequest } = require("firebase-functions/https");
const cors = require("cors")

admin.initializeApp();
const corsHandler = cors({ origin: "*" })

const generateId = (length) => {
    let result = ""
    let chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    for (let i = 0; i < length; i++) {
        result += chars[Math.floor(Math.random() * (chars.length - 1))]
    }

    return result
}

const sendNotification = async (message) => {
    let t = await admin.credential.applicationDefault().getAccessToken()

    const options = {
        hostname: 'fcm.googleapis.com',
        port: 443,
        path: '/v1/projects/cabinet-refinishing-602b7/messages:send',
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${t.access_token}`,
            'Content-Type': 'application/json'
        }
    };


    const req = https.request(options, (res) => {
        let resp = ""
        res.on("data", (chunk) => {
            resp += chunk
        })

        res.on("end", () => {
            admin.firestore().collection("notResult").add({
                result: resp,
                created: Timestamp.now(),
                token: message.message.token
            })
        })
    })
    req.write(JSON.stringify(message));
    req.end();
}


exports.newRequest = onDocumentCreated("/requests/{requestId}", async (request) => {
    let data = request.data.data()
    let devices = await admin.firestore().collection("adminDevices").get()
    devices = devices.docs.map(d => d.data())


    let alreadyNotified = []

    for (let i = 0; i < devices.length; i++) {
        let device = devices[i]
        if (!alreadyNotified.includes(device.token)) {
            const message = {
                message: {
                    data: {
                        title: "Nueva solicitud de servicio",
                        body: `${data.name} solicitó un servicio desde la página`,
                        url: `/request/${data.id}`,
                        data: `/request/${data.id}`
                    },
                    token: device.token
                }
            }

            await sendNotification(message)
            alreadyNotified.push(device.token)
        }
    }
})



