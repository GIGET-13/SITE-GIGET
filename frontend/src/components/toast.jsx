import { toast as baseToast } from "sonner"

const defaultOptions = {
    cancel: {
        label: "X",
    },
    cancelButtonStyle: {
        background: "red",
        color: "white",
    },
}

export const toast = (message, options = {}) => {
    return baseToast(message, { ...defaultOptions, ...options })
}

toast.success = (message, options = {}) => {
    return baseToast.success(message, { ...defaultOptions, ...options })
}

toast.error = (message, options = {}) => {
    return baseToast.error(message, { ...defaultOptions, ...options })
}

toast.info = (message, options = {}) => {
    return baseToast.info(message, { ...defaultOptions, ...options })
}

toast.warning = (message, options = {}) => {
    return baseToast.warning(message, { ...defaultOptions, ...options })
}