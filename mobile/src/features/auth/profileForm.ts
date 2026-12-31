export type ProfileFormValues = {
  name: string;
  email: string;
  photo?: string | null;
};

export type ProfileUpdateInput = ProfileFormValues;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeProfileForm(
  values: ProfileFormValues
): { data?: ProfileUpdateInput; error?: string } {
  const name = values.name.trim();
  const email = values.email.trim().toLowerCase();

  if (!name) return { error: 'Name is required' };
  if (!email) return { error: 'Email is required' };
  if (!EMAIL_PATTERN.test(email)) return { error: 'Enter a valid email' };

  return {
    data: {
      name,
      email,
      photo: values.photo,
    },
  };
}
