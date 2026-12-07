export type ProfileFormValues = {
  name: string;
  email: string;
  avatar: string;
};

export type ProfileUpdateInput = {
  name: string;
  email: string;
  avatar: string | null;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeProfileForm(
  values: ProfileFormValues
): { data?: ProfileUpdateInput; error?: string } {
  const name = values.name.trim();
  const email = values.email.trim().toLowerCase();
  const avatar = values.avatar.trim();

  if (!name) return { error: 'Name is required' };
  if (!email) return { error: 'Email is required' };
  if (!EMAIL_PATTERN.test(email)) return { error: 'Enter a valid email' };

  return {
    data: {
      name,
      email,
      avatar: avatar || null,
    },
  };
}
