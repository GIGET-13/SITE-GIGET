import * as Yup from 'yup';

export const validationSchema = Yup.object().shape({
    username: Yup.string()
        .min(3, "Le nom d'utilisateur doit contenir au moins 3 caractères")
        .max(70, "Le nom d'utilisateur ne doit pas dépasser 70 caractères")
        .matches(/^[^\s]+$/, "Le nom d'utilisateur ne doit pas contenir d'espaces.")
        .required("Le nom d'utilisateur est obligatoire"),
    password: Yup.string()
        .min(8, "Le mot de passe doit contenir au moins 8 caractères")
        .max(100, "Le mot de passe ne doit pas dépasser 100 caractères")
        .required("Le mot de passe est obligatoire"),
});

export const validateForm = async (formData) => {
    try {
        await validationSchema.validate(formData, { abortEarly: false });
        return {};
    } catch (err) {
        const errors = {};
        err.inner.forEach((e) => {
            errors[e.path] = e.message;
        });
        return errors;
    }
};
