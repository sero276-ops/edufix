import type { LucideIcon } from 'lucide-react';
import { Equal, SquareFunction, Superscript, TrendingUp } from 'lucide-react';
import type { Tone } from '../lib/topics';

export interface Practice {
  latex: string;
  label?: string;
}

export interface Lesson {
  id: string;
  title: string;
  minutes: number;
  body: string;
  practice: Practice[];
}

export interface Course {
  id: string;
  topic: string;
  discipline: string;
  title: string;
  description: string;
  level: 'Базовый' | 'Средний';
  icon: LucideIcon;
  tone: Tone;
  lessons: Lesson[];
}

const r = String.raw;

export const COURSES: Course[] = [
  {
    id: 'linear',
    topic: 'linear_equations',
    discipline: 'algebra',
    title: 'Линейные уравнения',
    description: 'Перенос слагаемых, скобки и дроби, проверка корня',
    level: 'Базовый',
    icon: Equal,
    tone: 'violet',
    lessons: [
      {
        id: 'what-is',
        title: 'Что такое линейное уравнение',
        minutes: 6,
        body: r`Линейное уравнение с одной переменной приводится к виду

$$ax + b = 0,$$

где $a$ и $b$ — числа, а $x$ — неизвестное. Слово «линейное» означает, что $x$ входит только в первой степени: нет $x^2$, $\sqrt{x}$ или $\frac{1}{x}$.

**Сколько корней?**

- если $a \neq 0$, корень один: $x = -\dfrac{b}{a}$;
- если $a = 0$ и $b = 0$, подходит любое $x$ (бесконечно много корней);
- если $a = 0$ и $b \neq 0$, корней нет — получается неверное равенство вроде $0 = 5$.

**Пример.** $4x - 12 = 0 \Rightarrow 4x = 12 \Rightarrow x = 3$.

> Главная идея решения: оставить $x$ с одной стороны знака равенства, а числа — с другой, не нарушая равенства.`,
        practice: [{ latex: '4x - 12 = 0' }, { latex: '7 - x = 0' }],
      },
      {
        id: 'transfer',
        title: 'Перенос слагаемых и деление',
        minutes: 7,
        body: r`С обеими частями уравнения можно делать одно и то же действие — равенство сохранится.

1. **Перенос слагаемого** в другую часть меняет его знак: $x + 5 = 17 \;\Leftrightarrow\; x = 17 - 5$.
2. **Деление** обеих частей на одно и то же ненулевое число: $2x = 12 \;\Leftrightarrow\; x = 6$.

**Разберём** $2x + 5 = 17$:

$$2x + 5 - 5 = 17 - 5 \quad\Rightarrow\quad 2x = 12 \quad\Rightarrow\quad x = 6.$$

Если $x$ стоит в обеих частях, сначала соберите все слагаемые с $x$ слева:

$$5x - 3 = 2x + 9 \;\Rightarrow\; 5x - 2x = 9 + 3 \;\Rightarrow\; 3x = 12 \;\Rightarrow\; x = 4.$$`,
        practice: [{ latex: '2x + 5 = 17' }, { latex: '5x - 3 = 2x + 9' }],
      },
      {
        id: 'brackets',
        title: 'Скобки и дроби',
        minutes: 8,
        body: r`**Скобки.** Сначала раскройте их, умножив множитель перед скобкой на *каждое* слагаемое внутри:

$$3(x - 2) = 2x + 1 \;\Rightarrow\; 3x - 6 = 2x + 1 \;\Rightarrow\; x = 7.$$

**Дроби.** Умножьте обе части на общий знаменатель, чтобы дроби исчезли:

$$\frac{x}{2} + \frac{x}{3} = 5 \quad\big|\cdot 6 \quad\Rightarrow\quad 3x + 2x = 30 \;\Rightarrow\; x = 6.$$

Умножать нужно **все** слагаемые, включая те, что без дроби: $\frac{x}{4} - 1 = 2 \;\big|\cdot 4 \Rightarrow x - 4 = 8 \Rightarrow x = 12$.`,
        practice: [{ latex: '3(x - 2) = 2x + 1' }, { latex: '\\frac{x}{2} + \\frac{x}{3} = 5' }],
      },
      {
        id: 'check',
        title: 'Проверка и типичные ошибки',
        minutes: 5,
        body: r`**Проверка** — подставьте найденный корень в исходное уравнение. Для $2x + 5 = 17$ и $x = 6$: $2 \cdot 6 + 5 = 17$ ✓.

**Где ошибаются чаще всего**

- забывают поменять знак при переносе: из $x - 4 = 10$ получают $x = 6$ вместо $x = 14$;
- делят не на коэффициент, а вычитают его: из $3x = 12$ пишут $x = 9$;
- при раскрытии $-(x - 3)$ теряют знак у второго слагаемого: правильно $-x + 3$;
- при умножении на общий знаменатель пропускают слагаемое без дроби.

Если ответ — дробь, оставьте её несократимой: $6x = 4 \Rightarrow x = \frac{2}{3}$.`,
        practice: [{ latex: '-(x - 3) = 2x - 9' }, { latex: '6x = 4' }],
      },
    ],
  },
  {
    id: 'quadratic',
    topic: 'quadratic_equations',
    discipline: 'algebra',
    title: 'Квадратные уравнения',
    description: 'Неполные уравнения, дискриминант, теорема Виета',
    level: 'Средний',
    icon: Superscript,
    tone: 'blue',
    lessons: [
      {
        id: 'incomplete',
        title: 'Вид уравнения и неполные уравнения',
        minutes: 7,
        body: r`Квадратное уравнение: $ax^2 + bx + c = 0$, где $a \neq 0$.

Если $b = 0$ или $c = 0$, уравнение называют **неполным** — его решают без формул.

- $b = 0$: $\;x^2 - 9 = 0 \Rightarrow x^2 = 9 \Rightarrow x = \pm 3$.
- $c = 0$: вынесите $x$ за скобки: $\;x^2 - 4x = 0 \Rightarrow x(x - 4) = 0 \Rightarrow x = 0$ или $x = 4$.

Произведение равно нулю, когда хотя бы один множитель равен нулю — это правило понадобится постоянно.

Если $x^2 = -4$, действительных корней нет: квадрат не бывает отрицательным.`,
        practice: [{ latex: 'x^2 - 9 = 0' }, { latex: 'x^2 - 4x = 0' }],
      },
      {
        id: 'discriminant',
        title: 'Дискриминант',
        minutes: 9,
        body: r`Для полного уравнения $ax^2 + bx + c = 0$ считаем дискриминант

$$D = b^2 - 4ac.$$

- $D > 0$ — два корня: $x_{1,2} = \dfrac{-b \pm \sqrt{D}}{2a}$;
- $D = 0$ — один корень: $x = -\dfrac{b}{2a}$;
- $D < 0$ — действительных корней нет.

**Пример.** $x^2 - 5x + 6 = 0$: $\;a = 1,\ b = -5,\ c = 6$.

$$D = 25 - 24 = 1, \qquad x_{1,2} = \frac{5 \pm 1}{2} \;\Rightarrow\; x_1 = 2,\ x_2 = 3.$$`,
        practice: [{ latex: 'x^2 - 5x + 6 = 0' }, { latex: '2x^2 + 3x - 2 = 0' }],
      },
      {
        id: 'vieta',
        title: 'Теорема Виета',
        minutes: 6,
        body: r`Если у уравнения $ax^2 + bx + c = 0$ есть корни $x_1$ и $x_2$, то

$$x_1 + x_2 = -\frac{b}{a}, \qquad x_1 \cdot x_2 = \frac{c}{a}.$$

Для приведённого уравнения ($a = 1$) корни часто угадываются устно. Для $x^2 - 7x + 10 = 0$ ищем два числа с суммой $7$ и произведением $10$: это $2$ и $5$.

Виета удобно использовать и для **проверки**: найденные по дискриминанту корни должны давать нужные сумму и произведение.`,
        practice: [{ latex: 'x^2 - 7x + 10 = 0' }, { latex: 'x^2 + x - 12 = 0' }],
      },
      {
        id: 'mistakes',
        title: 'Типичные ошибки',
        minutes: 5,
        body: r`- **Знак у $b$.** В $x^2 - 5x + 6 = 0$ коэффициент $b = -5$, поэтому $-b = 5$.
- **Знаменатель $2a$.** Делить нужно всю дробь $-b \pm \sqrt{D}$, а не только корень.
- **$D < 0$.** Это не ошибка в вычислениях: значит, действительных корней нет.
- **Полный квадрат.** $x^2 + 6x + 9 = (x + 3)^2$, поэтому корень один: $x = -3$.
- **Деление на $x$.** В $x^2 = 3x$ нельзя сокращать на $x$ — потеряете корень $x = 0$. Переносите и выносите за скобки: $x(x - 3) = 0$.`,
        practice: [{ latex: 'x^2 + 6x + 9 = 0' }, { latex: 'x^2 = 3x' }],
      },
    ],
  },
  {
    id: 'derivatives',
    topic: 'derivatives',
    discipline: 'calculus',
    title: 'Производные',
    description: 'Смысл производной, таблица, правила и касательная',
    level: 'Средний',
    icon: TrendingUp,
    tone: 'teal',
    lessons: [
      {
        id: 'meaning',
        title: 'Смысл производной',
        minutes: 7,
        body: r`Производная показывает **скорость изменения** функции. Геометрически $f'(a)$ — угловой коэффициент касательной к графику в точке $x = a$.

Определение через предел:

$$f'(x) = \lim_{h \to 0} \frac{f(x + h) - f(x)}{h}.$$

**Пример.** Для $f(x) = x^2$:

$$\frac{(x + h)^2 - x^2}{h} = \frac{2xh + h^2}{h} = 2x + h \;\xrightarrow{h \to 0}\; 2x.$$

Значит, $(x^2)' = 2x$: в точке $x = 3$ функция растёт со скоростью $6$.`,
        practice: [{ latex: "f(x) = x^2,\\; f'(3) = ?" }],
      },
      {
        id: 'table',
        title: 'Таблица производных',
        minutes: 6,
        body: r`| Функция | Производная |
|---|---|
| $c$ (константа) | $0$ |
| $x^n$ | $n x^{n-1}$ |
| $\sin x$ | $\cos x$ |
| $\cos x$ | $-\sin x$ |
| $e^x$ | $e^x$ |
| $\ln x$ | $\dfrac{1}{x}$ |

Степенная формула работает и для дробных и отрицательных степеней: $(\sqrt{x})' = (x^{1/2})' = \dfrac{1}{2\sqrt{x}}$, $\;\left(\dfrac{1}{x}\right)' = -\dfrac{1}{x^2}$.`,
        practice: [{ latex: "f(x) = x^5 + \\sin x,\\; f'(x) = ?" }, { latex: "f(x) = \\sqrt{x},\\; f'(4) = ?" }],
      },
      {
        id: 'rules',
        title: 'Правила дифференцирования',
        minutes: 9,
        body: r`- Сумма: $(u + v)' = u' + v'$; множитель-константа выносится: $(c\,u)' = c\,u'$.
- Произведение: $(uv)' = u'v + uv'$.
- Частное: $\left(\dfrac{u}{v}\right)' = \dfrac{u'v - uv'}{v^2}$.
- **Сложная функция:** $\big(f(g(x))\big)' = f'(g(x)) \cdot g'(x)$.

**Пример на сложную функцию.** $(3x^2 + 1)^5$: внешняя функция — пятая степень, внутренняя — $3x^2 + 1$.

$$\big((3x^2 + 1)^5\big)' = 5(3x^2 + 1)^4 \cdot 6x = 30x(3x^2 + 1)^4.$$`,
        practice: [{ latex: "f(x) = (3x^2 + 1)^5,\\; f'(x) = ?" }, { latex: "f(x) = x^2 \\sin x,\\; f'(x) = ?" }],
      },
      {
        id: 'tangent',
        title: 'Производная в точке и касательная',
        minutes: 7,
        body: r`Уравнение касательной к графику $y = f(x)$ в точке $x = a$:

$$y = f(a) + f'(a)(x - a).$$

**Пример.** $f(x) = x^3$, $a = 2$.

1. $f(2) = 8$.
2. $f'(x) = 3x^2$, поэтому $f'(2) = 12$.
3. $y = 8 + 12(x - 2) = 12x - 16$.

Если $f'(a) > 0$, функция в этой точке возрастает, если $f'(a) < 0$ — убывает, а $f'(a) = 0$ — кандидат на экстремум.`,
        practice: [{ latex: "f(x) = x^3,\\; f'(2) = ?" }, { latex: 'y = x^2 - 4x,\\; \\text{касательная при } x = 1' }],
      },
    ],
  },
  {
    id: 'integrals',
    topic: 'integrals',
    discipline: 'calculus',
    title: 'Интегралы',
    description: 'Первообразная, таблица интегралов, Ньютон–Лейбниц',
    level: 'Средний',
    icon: SquareFunction,
    tone: 'orange',
    lessons: [
      {
        id: 'antiderivative',
        title: 'Первообразная и неопределённый интеграл',
        minutes: 7,
        body: r`Функция $F$ — **первообразная** для $f$, если $F'(x) = f(x)$. Все первообразные отличаются на константу:

$$\int f(x)\,dx = F(x) + C.$$

Главная формула — степенная:

$$\int x^n\,dx = \frac{x^{n+1}}{n+1} + C, \qquad n \neq -1.$$

Например, $\int x^2\,dx = \dfrac{x^3}{3} + C$. Для $n = -1$ формула не работает: $\int \dfrac{dx}{x} = \ln|x| + C$.

Проверка всегда одна — продифференцируйте ответ: $\left(\dfrac{x^3}{3} + C\right)' = x^2$ ✓.`,
        practice: [{ latex: '\\int x^2\\,dx' }, { latex: '\\int (3x^2 - 2x)\\,dx' }],
      },
      {
        id: 'table',
        title: 'Свойства и таблица интегралов',
        minutes: 6,
        body: r`Интеграл **линеен**: $\int (a f + b g)\,dx = a \int f\,dx + b \int g\,dx$.

| Функция | Интеграл |
|---|---|
| $x^n,\ n \neq -1$ | $\dfrac{x^{n+1}}{n+1} + C$ |
| $\dfrac{1}{x}$ | $\ln\lvert x\rvert + C$ |
| $e^x$ | $e^x + C$ |
| $\sin x$ | $-\cos x + C$ |
| $\cos x$ | $\sin x + C$ |

**Пример.** $\int (4x^3 + \cos x)\,dx = x^4 + \sin x + C$.`,
        practice: [{ latex: '\\int (4x^3 + \\cos x)\\,dx' }, { latex: '\\int e^x\\,dx' }],
      },
      {
        id: 'newton-leibniz',
        title: 'Определённый интеграл',
        minutes: 8,
        body: r`Определённый интеграл считают по формуле **Ньютона–Лейбница**:

$$\int_a^b f(x)\,dx = F(b) - F(a),$$

где $F$ — любая первообразная. Константа $C$ сокращается, поэтому её не пишут.

**Примеры.**

$$\int_0^2 2x\,dx = x^2\Big|_0^2 = 4 - 0 = 4.$$

$$\int_1^3 x^2\,dx = \frac{x^3}{3}\Big|_1^3 = 9 - \frac{1}{3} = \frac{26}{3}.$$`,
        practice: [{ latex: '\\int_0^2 2x\\,dx' }, { latex: '\\int_1^3 x^2\\,dx' }],
      },
      {
        id: 'area',
        title: 'Площадь и типичные ошибки',
        minutes: 6,
        body: r`Если $f(x) \ge 0$ на $[a, b]$, то $\int_a^b f(x)\,dx$ — площадь под графиком. Например, $\int_0^{\pi} \sin x\,dx = -\cos x\Big|_0^{\pi} = 1 + 1 = 2$.

**Где ошибаются**

- забывают $+C$ в неопределённом интеграле;
- путают знак: $\int \sin x\,dx = -\cos x + C$, а не $\cos x$;
- применяют степенную формулу к $\frac{1}{x}$ — получают деление на ноль;
- для площади фигуры ниже оси $Ox$ интеграл отрицательный — берите модуль.`,
        practice: [{ latex: '\\int_0^{\\pi} \\sin x\\,dx' }, { latex: '\\int_1^e \\frac{1}{x}\\,dx' }],
      },
    ],
  },
];

export const courseById = (id: string | undefined) => COURSES.find((c) => c.id === id);
export const courseByTopic = (topic: string | null | undefined) => COURSES.find((c) => c.topic === topic);
export const totalLessons = COURSES.reduce((n, c) => n + c.lessons.length, 0);
