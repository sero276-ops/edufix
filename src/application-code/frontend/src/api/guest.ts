/**
 * Идентификатор гостя: случайный UUID, который браузер создаёт при первом входе.
 * Сервер по нему отличает одного ученика от другого. Имя и почту никуда не отправляем.
 */
const KEY = 'edufix-guest';
let memory: string | null = null;

const randomUuid = () => {
  if (crypto.randomUUID) return crypto.randomUUID();
  // http без TLS (например, просмотр с телефона по локальной сети): randomUUID недоступен
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

export function guestId(): string {
  if (memory) return memory;
  try {
    memory = localStorage.getItem(KEY);
    if (!memory) {
      memory = randomUuid();
      localStorage.setItem(KEY, memory);
    }
  } catch {
    memory ??= randomUuid(); // приватный режим: гость живёт до закрытия вкладки
  }
  return memory;
}
