import CryptoJS from 'crypto-js'


const SECRET_KEY = import.meta.env.VITE_CRYPTOJS_TOKEN

export function encrypt(text) {
    return CryptoJS.AES.encrypt(text, SECRET_KEY).toString()
}

export function decrypt(cipherText) {
    try {
        const bytes = CryptoJS.AES.decrypt(cipherText, SECRET_KEY)
        return bytes.toString(CryptoJS.enc.Utf8)
    } catch (e) {
        console.error("Erreur de déchiffrement :", e)
        return ''
    }
}
