// Фразы только для тех, кто учит АНГЛИЙСКИЙ (с русского или с иврита). У иврита — свои наборы.
// Темы построены вокруг английской грамматики: to be, Present Simple/Continuous, Past Simple,
// Present Perfect, условные предложения, модальные глаголы, пассив, фразовые глаголы, связки.
// Фраза: [en, ru, he, варианты на английском, подсказка ru, подсказка en].
// Краткие и полные формы (I'm / I am, don't / do not) засчитываются автоматически.
// Формы первого лица в иврите — мужской род.

export const EN_SETS = [
  // ---------- 1 · Beginner / A1 ----------
  {
    id: 'e1_be', level: 1, ru: 'Я, ты, он: глагол to be', en: 'Me and you: to be',
    items: [
      ['Hi, I’m Dani. What’s your name?', 'Привет, я Дани. Как тебя зовут?', 'היי, אני דני. איך קוראים לך?', ['Hello, I’m Dani. What’s your name?'], 'I’m = I am', 'I’m = I am'],
      ['Nice to meet you.', 'Приятно познакомиться.', 'נעים להכיר.', ['Pleased to meet you.'], '', ''],
      ['And where are you from?', 'А ты откуда?', 'ואתה, מאיפה אתה?', ['Where are you from?'], 'вопрос: are + you', 'question: are + you'],
      ['I’m from Israel, but I live in Haifa.', 'Я из Израиля, но живу в Хайфе.', 'אני מישראל, אבל אני גר בחיפה.', [], '', ''],
      ['She’s my sister. She’s a doctor.', 'Она моя сестра. Она врач.', 'היא אחותי. היא רופאה.', ['She is my sister. She is a doctor.'], 'перед профессией — a: a doctor', 'a before a job: a doctor'],
      ['We aren’t at home right now.', 'Нас сейчас нет дома.', 'אנחנו לא בבית עכשיו.', ['We’re not at home right now.', 'We are not home right now.'], 'aren’t = are not', ''],
      ['Is this your bag?', 'Это твоя сумка?', 'זה התיק שלך?', [], '', ''],
      ['How old are you? — I’m thirty-five.', 'Сколько тебе лет? — Мне тридцать пять.', 'בן כמה אתה? — אני בן שלושים וחמש.', ['How old are you? I’m 35.'], 'возраст — через to be: I am 35', ''],
      ['I’m tired and a bit hungry.', 'Я устал и немного голоден.', 'אני עייף וקצת רעב.', ['I’m tired and a little hungry.'], 'состояние — тоже to be: I am tired', ''],
      ['My phone number is 054 123 4567.', 'Мой номер телефона 054 123 4567.', 'מספר הטלפון שלי הוא 054 123 4567.', [], 'цифры по одной: oh-five-four', 'digits one by one'],
    ],
  },
  {
    id: 'e1_present', level: 1, ru: 'Каждый день: Present Simple', en: 'Every day: Present Simple',
    items: [
      ['I get up at seven every day.', 'Я встаю в семь каждый день.', 'אני קם בשבע כל יום.', ['Every day I get up at seven.'], '', ''],
      ['He works in an office.', 'Он работает в офисе.', 'הוא עובד במשרד.', [], 'he/she/it — окончание -s: works', 'he/she/it adds -s'],
      ['She doesn’t drink coffee.', 'Она не пьёт кофе.', 'היא לא שותה קפה.', [], 'отрицание: doesn’t + глагол без -s', 'doesn’t + base verb'],
      ['Do you speak Russian?', 'Ты говоришь по-русски?', 'אתה מדבר רוסית?', [], 'вопрос начинается с do', 'questions start with do'],
      ['What time do you finish work?', 'Во сколько ты заканчиваешь работу?', 'באיזו שעה אתה מסיים לעבוד?', ['When do you finish work?'], '', ''],
      ['We usually have dinner at home.', 'Мы обычно ужинаем дома.', 'אנחנו בדרך כלל אוכלים ארוחת ערב בבית.', ['We usually eat dinner at home.'], 'usually стоит перед глаголом', 'usually goes before the verb'],
      ['My son goes to school by bus.', 'Мой сын ездит в школу на автобусе.', 'הבן שלי נוסע לבית הספר באוטובוס.', [], 'go → goes', ''],
      ['I don’t understand. Can you say it again?', 'Я не понимаю. Можешь сказать ещё раз?', 'אני לא מבין. אתה יכול להגיד את זה שוב?', ['I don’t understand. Could you say it again?'], '', ''],
      ['How often do you go to the gym?', 'Как часто ты ходишь в спортзал?', 'כמה פעמים אתה הולך לחדר כושר?', [], 'how often — как часто', ''],
      ['It rains a lot here in winter.', 'Здесь зимой много дождей.', 'יורד פה הרבה גשם בחורף.', ['It rains a lot in winter here.'], 'про погоду — it: it rains', 'weather uses it'],
    ],
  },
  {
    id: 'e1_there', level: 1, ru: 'Где что: there is / there are', en: 'Where things are: there is / there are',
    items: [
      ['There’s a pharmacy near my house.', 'Рядом с моим домом есть аптека.', 'יש בית מרקחת ליד הבית שלי.', ['There is a pharmacy near my house.'], '«есть» = there is', '“there is” = something exists'],
      ['Are there any good restaurants here?', 'Здесь есть хорошие рестораны?', 'יש פה מסעדות טובות?', [], 'вопрос: are there any…', ''],
      ['There aren’t any chairs in the room.', 'В комнате нет стульев.', 'אין כיסאות בחדר.', ['There are no chairs in the room.'], '', ''],
      ['The keys are on the table.', 'Ключи на столе.', 'המפתחות על השולחן.', [], 'on — на поверхности', 'on = on a surface'],
      ['The bank is next to the post office.', 'Банк рядом с почтой.', 'הבנק נמצא ליד הדואר.', ['The bank is beside the post office.'], 'next to — рядом с', ''],
      ['Excuse me, where is the bus stop?', 'Извините, где автобусная остановка?', 'סליחה, איפה התחנה של האוטובוס?', ['Excuse me, where’s the bus stop?'], '', ''],
      ['It’s on the left, opposite the park.', 'Это слева, напротив парка.', 'זה משמאל, מול הפארק.', [], 'opposite — напротив', ''],
      ['There are three bedrooms in our flat.', 'В нашей квартире три спальни.', 'יש שלושה חדרי שינה בדירה שלנו.', ['Our apartment has three bedrooms.', 'Our flat has three bedrooms.'], 'flat (брит.) = apartment (амер.)', 'flat (UK) = apartment (US)'],
      ['How much are these shoes?', 'Сколько стоят эти туфли?', 'כמה עולות הנעליים האלה?', ['How much do these shoes cost?'], 'shoes — мн. ч., поэтому are', 'plural, so are'],
      ['Is there a toilet here?', 'Здесь есть туалет?', 'יש פה שירותים?', ['Is there a bathroom here?', 'Is there a restroom here?'], 'в США чаще bathroom / restroom', 'US: bathroom / restroom'],
    ],
  },
  {
    id: 'e1_can', level: 1, ru: 'Могу, хочу, люблю', en: 'Can, want, like',
    items: [
      ['Can I have a coffee, please?', 'Можно мне кофе, пожалуйста?', 'אפשר לקבל קפה, בבקשה?', ['Could I have a coffee, please?', 'A coffee, please.'], 'Can I have… — вежливая просьба', 'polite way to order'],
      ['I can swim, but I can’t drive.', 'Я умею плавать, но не умею водить.', 'אני יודע לשחות, אבל אני לא יודע לנהוג.', [], 'can — и «могу», и «умею»', ''],
      ['I want to learn English.', 'Я хочу выучить английский.', 'אני רוצה ללמוד אנגלית.', [], 'want + to + глагол', 'want + to + verb'],
      ['I’d like a table for two.', 'Я бы хотел столик на двоих.', 'הייתי רוצה שולחן לשניים.', ['I would like a table for two.', 'A table for two, please.'], 'I’d like — вежливее, чем I want', 'more polite than I want'],
      ['I like reading, but I don’t like cooking.', 'Я люблю читать, но не люблю готовить.', 'אני אוהב לקרוא, אבל אני לא אוהב לבשל.', ['I like to read, but I don’t like to cook.'], 'like + -ing', ''],
      ['Can you help me?', 'Можешь мне помочь?', 'אתה יכול לעזור לי?', ['Could you help me?'], '', ''],
      ['Do you want to go for a walk?', 'Хочешь пойти погулять?', 'אתה רוצה ללכת לטייל?', ['Do you want to take a walk?'], 'go for a walk — пойти погулять', ''],
      ['My daughter loves dogs.', 'Моя дочь обожает собак.', 'הבת שלי מתה על כלבים.', ['My daughter really loves dogs.'], '', ''],
      ['Sorry, I can’t come today.', 'Извини, я сегодня не могу прийти.', 'סליחה, אני לא יכול לבוא היום.', [], 'can’t = cannot', ''],
      ['What do you want for dinner?', 'Что ты хочешь на ужин?', 'מה אתה רוצה לארוחת ערב?', [], 'for dinner — на ужин', ''],
    ],
  },
  {
    id: 'e1_time', level: 1, ru: 'Числа, время, дни', en: 'Numbers, time, days',
    items: [
      ['What time is it? — It’s half past six.', 'Который час? — Половина седьмого.', 'מה השעה? — שש וחצי.', ['What time is it? It’s six thirty.'], 'half past six = 6:30', ''],
      ['The meeting is on Monday at ten.', 'Встреча в понедельник в десять.', 'הפגישה ביום שני בעשר.', [], 'дни — on, время — at', 'on Monday, at ten'],
      ['My birthday is in May.', 'Мой день рождения в мае.', 'יום ההולדת שלי במאי.', [], 'месяцы — in', 'in May'],
      ['It costs twenty-five shekels.', 'Это стоит двадцать пять шекелей.', 'זה עולה עשרים וחמישה שקל.', [], '', ''],
      ['I’ll see you tomorrow morning.', 'Увидимся завтра утром.', 'נתראה מחר בבוקר.', ['See you tomorrow morning.'], '', ''],
      ['The shop is closed on Saturdays.', 'Магазин закрыт по субботам.', 'החנות סגורה בשבתות.', ['The store is closed on Saturdays.'], 'shop (брит.) = store (амер.)', ''],
      ['I have two children: a boy and a girl.', 'У меня двое детей: мальчик и девочка.', 'יש לי שני ילדים: בן ובת.', [], '«у меня есть» = I have', ''],
      ['We’re on the fourth floor.', 'Мы на четвёртом этаже.', 'אנחנו בקומה הרביעית.', ['We are on the fourth floor.'], '', ''],
      ['It takes twenty minutes by car.', 'На машине это двадцать минут.', 'זה לוקח עשרים דקות ברכב.', ['It’s twenty minutes by car.'], 'it takes… — занимает (время)', ''],
      ['See you at a quarter to eight.', 'Увидимся без четверти восемь.', 'נתראה ברבע לשמונה.', ['See you at seven forty-five.'], 'a quarter to eight = 7:45', ''],
    ],
  },

  // ---------- 2 · Elementary / A2 ----------
  {
    id: 'e2_past', level: 2, ru: 'Вчера: Past Simple', en: 'Yesterday: Past Simple',
    items: [
      ['I worked late yesterday.', 'Я вчера допоздна работал.', 'עבדתי עד מאוחר אתמול.', ['Yesterday I worked late.'], 'правильные глаголы: + ed', 'regular verbs: + ed'],
      ['We went to the beach on Saturday.', 'В субботу мы ходили на пляж.', 'הלכנו לים בשבת.', ['On Saturday we went to the beach.'], 'go → went (неправильный)', 'go → went'],
      ['Did you see the match last night?', 'Ты видел матч вчера вечером?', 'ראית את המשחק אתמול בערב?', ['Did you watch the game last night?'], 'вопрос: did + глагол без -ed', 'did + base verb'],
      ['I didn’t sleep well.', 'Я плохо спал.', 'לא ישנתי טוב.', ['I did not sleep well.'], 'отрицание: didn’t + глагол', ''],
      ['She bought a new car last month.', 'Она купила новую машину в прошлом месяце.', 'היא קנתה מכונית חדשה בחודש שעבר.', [], 'buy → bought', ''],
      ['Where were you at eight?', 'Где ты был в восемь?', 'איפה היית בשמונה?', [], 'to be в прошлом: was / were', 'was / were'],
      ['It was really hot yesterday.', 'Вчера было очень жарко.', 'היה ממש חם אתמול.', ['Yesterday it was really hot.'], '', ''],
      ['I lost my keys and called my wife.', 'Я потерял ключи и позвонил жене.', 'איבדתי את המפתחות והתקשרתי לאשתי.', [], 'lose → lost', ''],
      ['We met two years ago.', 'Мы познакомились два года назад.', 'הכרנו לפני שנתיים.', [], 'ago — «назад», ставится после срока', 'ago goes after the time'],
      ['What did you do at the weekend?', 'Что ты делал на выходных?', 'מה עשית בסוף השבוע?', ['What did you do on the weekend?', 'What did you do over the weekend?'], 'at the weekend (брит.) / on the weekend (амер.)', ''],
    ],
  },
  {
    id: 'e2_now', level: 2, ru: 'Прямо сейчас: Present Continuous', en: 'Right now: Present Continuous',
    items: [
      ['I’m driving, I’ll call you back.', 'Я за рулём, перезвоню.', 'אני נוהג, אני אחזור אליך.', ['I’m driving right now, I’ll call you back.'], 'сейчас в процессе: am + -ing', 'am + -ing for right now'],
      ['What are you doing?', 'Что ты делаешь?', 'מה אתה עושה?', ['What are you doing right now?'], '', ''],
      ['She’s talking on the phone.', 'Она говорит по телефону.', 'היא מדברת בטלפון.', ['She is on the phone.'], '', ''],
      ['It’s raining, take an umbrella.', 'Идёт дождь, возьми зонт.', 'יורד גשם, קח מטרייה.', ['It is raining, take an umbrella.'], '', ''],
      ['The kids aren’t sleeping yet.', 'Дети ещё не спят.', 'הילדים עוד לא ישנים.', ['The children aren’t asleep yet.', 'The kids are not sleeping yet.'], '', ''],
      ['Are you waiting for someone?', 'Ты кого-то ждёшь?', 'אתה מחכה למישהו?', [], 'wait for — ждать кого-то', ''],
      ['I’m looking for a pharmacy.', 'Я ищу аптеку.', 'אני מחפש בית מרקחת.', [], 'look for — искать', ''],
      ['We’re staying at a hotel near the sea.', 'Мы живём в гостинице у моря.', 'אנחנו גרים במלון ליד הים.', ['We are staying in a hotel near the sea.'], 'временно — staying, а не live', 'temporary: staying'],
      ['My English is getting better.', 'Мой английский становится лучше.', 'האנגלית שלי משתפרת.', ['My English is improving.'], 'get better — улучшаться', ''],
      ['I usually walk, but today I’m taking a taxi.', 'Обычно я хожу пешком, но сегодня беру такси.', 'בדרך כלל אני הולך ברגל, אבל היום אני לוקח מונית.', [], 'обычно — Simple, сегодня — Continuous', 'habit vs. today'],
    ],
  },
  {
    id: 'e2_plans', level: 2, ru: 'Планы: going to и will', en: 'Plans: going to and will',
    items: [
      ['I’m going to visit my parents this weekend.', 'В эти выходные я собираюсь навестить родителей.', 'אני הולך לבקר את ההורים שלי בסוף השבוע הזה.', ['This weekend I’m going to visit my parents.'], 'going to — план, уже решено', 'going to = a plan'],
      ['It’s going to rain.', 'Сейчас пойдёт дождь.', 'עומד לרדת גשם.', ['It’s going to rain soon.'], 'видно по признакам — going to', ''],
      ['I’ll help you with the bags.', 'Я помогу тебе с сумками.', 'אני אעזור לך עם התיקים.', ['I will help you with the bags.'], 'решение в момент речи — will', 'will = a decision now'],
      ['Are you going to buy that flat?', 'Ты собираешься купить эту квартиру?', 'אתה הולך לקנות את הדירה הזאת?', ['Are you going to buy that apartment?'], '', ''],
      ['I think it’ll be cold tomorrow.', 'Думаю, завтра будет холодно.', 'אני חושב שמחר יהיה קר.', ['I think it will be cold tomorrow.'], 'прогноз-мнение — will', ''],
      ['I won’t tell anyone.', 'Я никому не скажу.', 'אני לא אגיד לאף אחד.', ['I will not tell anyone.', 'I won’t tell anybody.'], 'won’t = will not', ''],
      ['What are you doing tonight?', 'Что ты делаешь сегодня вечером?', 'מה אתה עושה הערב?', ['What are your plans tonight?'], 'договорённость на вечер — Continuous', 'arrangements: Continuous'],
      ['We’re meeting at the café at six.', 'Мы встречаемся в кафе в шесть.', 'אנחנו נפגשים בבית הקפה בשש.', ['We are meeting at the cafe at six.'], '', ''],
      ['Maybe I’ll stay at home.', 'Может, я останусь дома.', 'אולי אני אשאר בבית.', ['I might stay at home.', 'Maybe I will stay home.'], '', ''],
      ['Shall I open the window?', 'Открыть окно?', 'לפתוח את החלון?', ['Should I open the window?', 'Do you want me to open the window?'], 'Shall I…? — предложить помощь', 'Shall I…? = offering'],
    ],
  },
  {
    id: 'e2_compare', level: 2, ru: 'Сравнения', en: 'Comparing things',
    items: [
      ['This flat is bigger than ours.', 'Эта квартира больше нашей.', 'הדירה הזאת גדולה יותר משלנו.', ['This apartment is bigger than ours.'], 'короткие прилагательные: -er than', 'short adjectives: -er than'],
      ['Tel Aviv is more expensive than Haifa.', 'Тель-Авив дороже Хайфы.', 'תל אביב יקרה יותר מחיפה.', [], 'длинные: more … than', 'long: more … than'],
      ['It’s the best pizza in town.', 'Это лучшая пицца в городе.', 'זאת הפיצה הכי טובה בעיר.', ['This is the best pizza in town.'], 'good → better → the best', ''],
      ['Today is worse than yesterday.', 'Сегодня хуже, чем вчера.', 'היום יותר גרוע מאתמול.', [], 'bad → worse → the worst', ''],
      ['My brother is as tall as me.', 'Мой брат такого же роста, как я.', 'אחי גבוה כמוני.', ['My brother is as tall as I am.'], 'as … as — такой же, как', ''],
      ['The train is faster than the bus.', 'Поезд быстрее автобуса.', 'הרכבת מהירה יותר מהאוטובוס.', [], '', ''],
      ['This is the most beautiful beach I know.', 'Это самый красивый пляж, который я знаю.', 'זה החוף הכי יפה שאני מכיר.', [], 'the most + длинное прилагательное', ''],
      ['Can you speak a bit slower?', 'Можешь говорить чуть медленнее?', 'אתה יכול לדבר קצת יותר לאט?', ['Could you speak a little more slowly?', 'Can you speak more slowly?'], '', ''],
      ['It’s not as hot as last summer.', 'Не так жарко, как прошлым летом.', 'לא חם כמו בקיץ שעבר.', ['It isn’t as hot as last summer.'], '', ''],
      ['Which one is cheaper?', 'Какой дешевле?', 'איזה מהם יותר זול?', ['Which is cheaper?'], '', ''],
    ],
  },
  {
    id: 'e2_travel', level: 2, ru: 'В поездке', en: 'Travelling',
    items: [
      ['I’d like to check in, please. I have a reservation.', 'Я бы хотел заселиться. У меня бронь.', 'הייתי רוצה לעשות צ׳ק־אין, בבקשה. יש לי הזמנה.', ['I’d like to check in. I have a booking.'], 'reservation / booking — бронь', ''],
      ['How do I get to the station?', 'Как мне добраться до вокзала?', 'איך אני מגיע לתחנה?', ['How can I get to the station?'], 'get to — добраться до', ''],
      ['Is breakfast included?', 'Завтрак включён?', 'ארוחת הבוקר כלולה?', [], '', ''],
      ['A return ticket to London, please.', 'Билет до Лондона туда и обратно, пожалуйста.', 'כרטיס הלוך ושוב ללונדון, בבקשה.', ['A round-trip ticket to London, please.'], 'return (брит.) = round-trip (амер.)', ''],
      ['Our flight was delayed for two hours.', 'Наш рейс задержали на два часа.', 'הטיסה שלנו התעכבה בשעתיים.', ['Our flight was two hours late.', 'Our flight was delayed by two hours.'], '', ''],
      ['Could you take a photo of us?', 'Не могли бы вы нас сфотографировать?', 'תוכל לצלם אותנו?', ['Could you take a picture of us?'], '', ''],
      ['The air conditioning in my room doesn’t work.', 'В моём номере не работает кондиционер.', 'המזגן בחדר שלי לא עובד.', ['The air conditioner in my room isn’t working.'], '', ''],
      ['Can I pay by card?', 'Можно оплатить картой?', 'אפשר לשלם בכרטיס?', ['Can I pay with a card?', 'Do you take cards?'], 'by card — картой, in cash — наличными', ''],
      ['Where can I buy a SIM card?', 'Где можно купить сим-карту?', 'איפה אפשר לקנות כרטיס סים?', [], '', ''],
      ['We need a taxi to the airport at five.', 'Нам нужно такси в аэропорт к пяти.', 'אנחנו צריכים מונית לשדה התעופה בחמש.', [], '', ''],
    ],
  },

  // ---------- 3 · Intermediate / B1 ----------
  {
    id: 'e3_perfect', level: 3, ru: 'Уже, ещё, никогда: Present Perfect', en: 'Already, yet, ever: Present Perfect',
    items: [
      ['I’ve already finished the report.', 'Я уже закончил отчёт.', 'כבר סיימתי את הדוח.', ['I have already finished the report.', 'I’ve finished the report already.'], 'результат к сейчас: have + 3-я форма', 'have + past participle'],
      ['Have you ever been to New York?', 'Ты когда-нибудь был в Нью-Йорке?', 'היית פעם בניו יורק?', [], 'опыт в жизни — Present Perfect', 'life experience'],
      ['I’ve never tried sushi.', 'Я никогда не пробовал суши.', 'אף פעם לא טעמתי סושי.', ['I have never tried sushi.'], '', ''],
      ['She hasn’t called yet.', 'Она ещё не позвонила.', 'היא עוד לא התקשרה.', ['She has not called yet.'], 'yet — в конце, в отрицаниях и вопросах', 'yet goes at the end'],
      ['We’ve lived here for ten years.', 'Мы живём здесь десять лет.', 'אנחנו גרים פה עשר שנים.', ['We have lived here for ten years.', 'We’ve been living here for ten years.'], 'по-русски настоящее, по-английски — Perfect', 'still true now'],
      ['I’ve known him since school.', 'Я знаю его со школы.', 'אני מכיר אותו מבית הספר.', ['I have known him since school.'], 'since — с какого момента, for — сколько', 'since a point, for a period'],
      ['Have you seen my glasses?', 'Ты не видел мои очки?', 'ראית את המשקפיים שלי?', [], '', ''],
      ['I’ve just got home.', 'Я только что пришёл домой.', 'רק עכשיו הגעתי הביתה.', ['I’ve just come home.', 'I just got home.'], 'just — только что', ''],
      ['How long have you worked here?', 'Сколько ты здесь работаешь?', 'כמה זמן אתה עובד פה?', ['How long have you been working here?'], '', ''],
      ['I saw that film last year, but I’ve forgotten the ending.', 'Я смотрел этот фильм в прошлом году, но забыл концовку.', 'ראיתי את הסרט הזה בשנה שעברה, אבל שכחתי את הסוף.', ['I saw that movie last year, but I’ve forgotten the ending.'], 'есть «когда» — Past Simple', 'with a past time: Past Simple'],
    ],
  },
  {
    id: 'e3_if', level: 3, ru: 'Если…: условные предложения', en: 'If…: conditionals',
    items: [
      ['If it rains, we’ll stay at home.', 'Если пойдёт дождь, мы останемся дома.', 'אם ירד גשם, נישאר בבית.', ['If it rains, we will stay home.', 'We’ll stay at home if it rains.'], 'после if — настоящее, хотя смысл будущий', 'present after if'],
      ['If you heat ice, it melts.', 'Если нагреть лёд, он тает.', 'אם מחממים קרח, הוא נמס.', [], '', ''],
      ['I’ll call you when I arrive.', 'Я позвоню, когда приеду.', 'אני אתקשר אליך כשאגיע.', ['I will call you when I arrive.', 'I’ll call you when I get there.'], 'после when — тоже настоящее', 'present after when'],
      ['If I had more time, I’d learn to play the guitar.', 'Если бы у меня было больше времени, я бы научился играть на гитаре.', 'אם היה לי יותר זמן, הייתי לומד לנגן בגיטרה.', ['If I had more time, I would learn the guitar.'], 'нереальное сейчас: if + past, would', 'unreal now: if + past, would'],
      ['If I were you, I’d take the job.', 'На твоём месте я бы согласился на эту работу.', 'במקומך, הייתי לוקח את העבודה.', ['If I were you, I would take the job.'], 'if I were you — «на твоём месте»', ''],
      ['What would you do if you won the lottery?', 'Что бы ты сделал, если бы выиграл в лотерею?', 'מה היית עושה אם היית זוכה בלוטו?', [], '', ''],
      ['Unless you hurry, you’ll miss the bus.', 'Если не поторопишься, опоздаешь на автобус.', 'אם לא תמהר, תפספס את האוטובוס.', ['If you don’t hurry, you’ll miss the bus.'], 'unless = if not', ''],
      ['I wouldn’t do that if I were you.', 'Я бы на твоём месте так не делал.', 'אני לא הייתי עושה את זה במקומך.', ['If I were you, I wouldn’t do that.'], '', ''],
      ['If you need anything, just let me know.', 'Если что-то понадобится, просто скажи.', 'אם תצטרך משהו, רק תגיד לי.', ['Just let me know if you need anything.'], 'let me know — дай знать', ''],
      ['As soon as I finish, I’ll send it to you.', 'Как только закончу, сразу пришлю тебе.', 'ברגע שאסיים, אשלח לך את זה.', ['I’ll send it to you as soon as I finish.'], '', ''],
    ],
  },
  {
    id: 'e3_modals', level: 3, ru: 'Совет и необходимость', en: 'Advice and obligation',
    items: [
      ['You should see a doctor.', 'Тебе стоит сходить к врачу.', 'כדאי לך ללכת לרופא.', ['You ought to see a doctor.'], 'should — совет', 'should = advice'],
      ['I have to work on Friday.', 'Мне надо работать в пятницу.', 'אני צריך לעבוד ביום שישי.', ['I’ve got to work on Friday.'], 'have to — так надо по обстоятельствам', ''],
      ['You don’t have to come if you’re busy.', 'Можешь не приходить, если занят.', 'אתה לא חייב לבוא אם אתה עסוק.', ['You don’t need to come if you’re busy.'], 'don’t have to — не обязательно', 'not necessary'],
      ['You mustn’t smoke here.', 'Здесь нельзя курить.', 'אסור לעשן פה.', ['You can’t smoke here.', 'Smoking isn’t allowed here.'], 'mustn’t — запрещено (не путать с don’t have to)', 'mustn’t = forbidden'],
      ['We need to leave in ten minutes.', 'Нам нужно выйти через десять минут.', 'אנחנו צריכים לצאת בעוד עשר דקות.', [], 'in ten minutes — через десять минут', ''],
      ['You’d better take a jacket.', 'Лучше возьми куртку.', 'כדאי שתיקח מעיל.', ['You had better take a jacket.'], 'had better — лучше бы (иначе будет плохо)', ''],
      ['Could you lend me some money?', 'Не мог бы ты одолжить мне денег?', 'תוכל להלוות לי קצת כסף?', ['Can you lend me some money?'], 'lend — дать в долг, borrow — взять', 'lend vs. borrow'],
      ['May I ask you a question?', 'Можно задать вам вопрос?', 'אפשר לשאול אותך שאלה?', ['Can I ask you a question?'], 'may — очень вежливо', ''],
      ['He might be late, the traffic is terrible.', 'Он может опоздать, пробки ужасные.', 'יכול להיות שהוא יאחר, יש פקקים נוראיים.', ['He may be late, the traffic is awful.'], 'might — возможно', 'might = maybe'],
      ['You must be tired after the flight.', 'Ты, наверное, устал после перелёта.', 'אתה בטח עייף אחרי הטיסה.', ['You must be exhausted after the flight.'], 'must be — наверняка (догадка)', 'must = I’m sure'],
    ],
  },
  {
    id: 'e3_phrasal', level: 3, ru: 'Фразовые глаголы', en: 'Phrasal verbs',
    items: [
      ['Can you pick me up at six?', 'Можешь забрать меня в шесть?', 'אתה יכול לאסוף אותי בשש?', [], 'pick up — забрать (кого-то)', ''],
      ['I need to find out what happened.', 'Мне нужно выяснить, что случилось.', 'אני צריך לברר מה קרה.', [], 'find out — выяснить', ''],
      ['Don’t give up, you’re almost there.', 'Не сдавайся, ты почти у цели.', 'אל תוותר, אתה כמעט שם.', [], 'give up — сдаваться / бросить', ''],
      ['We ran out of milk.', 'У нас кончилось молоко.', 'נגמר לנו החלב.', ['We’ve run out of milk.'], 'run out of — закончиться', ''],
      ['Please turn off the lights.', 'Пожалуйста, выключи свет.', 'בבקשה תכבה את האורות.', ['Please switch off the lights.', 'Turn off the lights, please.'], 'turn on / off — включить / выключить', ''],
      ['I’m looking forward to seeing you.', 'С нетерпением жду встречи с тобой.', 'אני מחכה לראות אותך.', ['I look forward to seeing you.'], 'look forward to + -ing', ''],
      ['Let’s put off the meeting until Monday.', 'Давай отложим встречу до понедельника.', 'בוא נדחה את הפגישה ליום שני.', ['Let’s postpone the meeting until Monday.', 'Let’s put the meeting off until Monday.'], 'put off — отложить', ''],
      ['She takes after her mother.', 'Она похожа на маму.', 'היא דומה לאמא שלה.', ['She looks like her mother.'], 'take after — пойти в (родителя)', ''],
      ['I get on well with my neighbours.', 'Я хорошо лажу с соседями.', 'אני מסתדר טוב עם השכנים שלי.', ['I get along well with my neighbors.'], 'get on / get along with — ладить', ''],
      ['Could you fill in this form?', 'Не могли бы вы заполнить эту форму?', 'תוכל למלא את הטופס הזה?', ['Could you fill out this form?'], 'fill in (брит.) = fill out (амер.)', ''],
    ],
  },
  {
    id: 'e3_used', level: 3, ru: 'Раньше и теперь', en: 'Then and now',
    items: [
      ['I used to smoke, but I stopped.', 'Раньше я курил, но бросил.', 'פעם עישנתי, אבל הפסקתי.', ['I used to smoke, but I quit.'], 'used to — раньше было, теперь нет', 'used to = past habit'],
      ['We used to live in Moscow.', 'Раньше мы жили в Москве.', 'פעם גרנו במוסקבה.', [], '', ''],
      ['Did you use to play football?', 'Ты раньше играл в футбол?', 'שיחקת פעם כדורגל?', ['Did you play football when you were younger?'], 'вопрос: did you use to (без d)', 'did you use to'],
      ['I’m used to the heat now.', 'Я уже привык к жаре.', 'כבר התרגלתי לחום.', ['I’m used to the heat by now.'], 'be used to — привыкнуть (не путать с used to)', 'be used to = accustomed'],
      ['I’m getting used to driving on the left.', 'Я привыкаю ездить по левой стороне.', 'אני מתרגל לנהוג בצד שמאל.', [], 'get used to + -ing — привыкать', ''],
      ['The city has changed a lot.', 'Город сильно изменился.', 'העיר השתנתה מאוד.', ['The city has changed a great deal.'], '', ''],
      ['When I was a kid, I wanted to be a pilot.', 'В детстве я хотел стать лётчиком.', 'כשהייתי ילד, רציתי להיות טייס.', ['As a kid I wanted to be a pilot.', 'When I was a child, I wanted to be a pilot.'], 'в детстве = when I was a kid', ''],
      ['I didn’t use to like vegetables.', 'Раньше я не любил овощи.', 'פעם לא אהבתי ירקות.', ['I never used to like vegetables.'], '', ''],
      ['Things were different back then.', 'Тогда всё было по-другому.', 'אז הכול היה שונה.', ['Things were different in those days.'], 'back then — в те времена', ''],
      ['Nowadays people work from home more often.', 'Сейчас люди чаще работают из дома.', 'היום אנשים עובדים מהבית יותר.', ['These days people work from home more.'], 'nowadays — в наше время', ''],
    ],
  },

  // ---------- 4 · Upper-Intermediate / B2 ----------
  {
    id: 'e4_regret', level: 4, ru: 'Сожаления: если бы тогда…', en: 'Regrets: if only…',
    items: [
      ['If I had known, I would have told you.', 'Если бы я знал, я бы тебе сказал.', 'אם הייתי יודע, הייתי אומר לך.', ['If I’d known, I would’ve told you.'], 'прошлое, которого не было: had + 3-я форма, would have', 'unreal past'],
      ['I wish I had more free time.', 'Жаль, что у меня мало свободного времени.', 'הלוואי שהיה לי יותר זמן פנוי.', [], 'wish + past — жаль, что сейчас не так', 'wish + past = now'],
      ['I wish I hadn’t said that.', 'Зря я это сказал.', 'חבל שאמרתי את זה.', ['I wish I had not said that.'], 'wish + had done — жаль о прошлом', 'wish + past perfect'],
      ['We would have arrived on time if there hadn’t been so much traffic.', 'Мы бы приехали вовремя, если бы не пробки.', 'היינו מגיעים בזמן אם לא היו כל כך הרבה פקקים.', ['If there hadn’t been so much traffic, we’d have arrived on time.'], '', ''],
      ['You should have asked me first.', 'Надо было сначала спросить меня.', 'היית צריך לשאול אותי קודם.', ['You should’ve asked me first.'], 'should have — надо было (а не сделал)', 'should have = criticism'],
      ['If only I’d listened to my parents.', 'Если бы я только послушал родителей.', 'לו רק הייתי מקשיב להורים שלי.', ['If only I had listened to my parents.'], '', ''],
      ['He could have been a great musician.', 'Он мог бы стать отличным музыкантом.', 'הוא יכול היה להיות מוזיקאי מעולה.', [], 'could have — мог бы (но не стал)', ''],
      ['I’d rather you didn’t tell anyone.', 'Я бы предпочёл, чтобы ты никому не говорил.', 'הייתי מעדיף שלא תספר לאף אחד.', ['I would rather you didn’t tell anyone.'], 'I’d rather + past — предпочёл бы', ''],
      ['If I hadn’t moved here, I wouldn’t have met my wife.', 'Если бы я не переехал сюда, я бы не встретил жену.', 'אם לא הייתי עובר לפה, לא הייתי פוגש את אשתי.', [], '', ''],
      ['It’s high time we started saving money.', 'Давно пора начать откладывать деньги.', 'הגיע הזמן שנתחיל לחסוך כסף.', ['It’s about time we started saving money.'], 'it’s time + past — давно пора', ''],
    ],
  },
  {
    id: 'e4_passive', level: 4, ru: 'Пассив и официальный тон', en: 'Passive and formal tone',
    items: [
      ['The building was built in 1920.', 'Здание построено в 1920 году.', 'הבניין נבנה ב־1920.', [], 'пассив: be + 3-я форма', 'be + past participle'],
      ['Your order has been sent.', 'Ваш заказ отправлен.', 'ההזמנה שלך נשלחה.', ['Your order has been shipped.'], '', ''],
      ['The meeting will be held on Thursday.', 'Встреча состоится в четверг.', 'הפגישה תתקיים ביום חמישי.', [], 'be held — проводиться', ''],
      ['I’m having my car repaired.', 'Мне ремонтируют машину.', 'מתקנים לי את הרכב.', ['I’m getting my car fixed.'], 'have something done — кто-то делает для тебя', 'have something done'],
      ['It is said that the company is in trouble.', 'Говорят, что у компании проблемы.', 'אומרים שהחברה בבעיה.', ['People say the company is in trouble.'], '', ''],
      ['Smoking is not permitted in this area.', 'Курение в этой зоне запрещено.', 'העישון אסור באזור הזה.', ['Smoking is not allowed in this area.'], '', ''],
      ['I was told to wait here.', 'Мне сказали подождать здесь.', 'אמרו לי לחכות פה.', [], 'по-русски «мне сказали», по-английски — I was told', ''],
      ['Please find the documents attached.', 'Документы прилагаются.', 'מצורפים המסמכים.', ['Please find attached the documents.', 'The documents are attached.'], 'стандарт делового письма', 'standard email phrase'],
      ['The problem is being looked into.', 'Проблемой сейчас занимаются.', 'הבעיה נבדקת כרגע.', ['The issue is being looked into.'], 'look into — разбираться', ''],
      ['We regret to inform you that the flight has been cancelled.', 'С сожалением сообщаем, что рейс отменён.', 'אנו מצטערים להודיע שהטיסה בוטלה.', ['We regret to inform you that the flight has been canceled.'], 'cancelled (брит.) / canceled (амер.)', ''],
    ],
  },
  {
    id: 'e4_linkers', level: 4, ru: 'Связки и аргументы', en: 'Linking ideas',
    items: [
      ['Although I was exhausted, I finished the work.', 'Хотя я был без сил, я закончил работу.', 'למרות שהייתי גמור, סיימתי את העבודה.', ['Even though I was exhausted, I finished the work.'], 'although + предложение', 'although + clause'],
      ['Despite the rain, the concert went ahead.', 'Несмотря на дождь, концерт состоялся.', 'למרות הגשם, ההופעה התקיימה.', ['In spite of the rain, the concert went ahead.'], 'despite + существительное (без of)', 'despite + noun'],
      ['The plan is good. However, it’s too expensive.', 'План хороший. Однако он слишком дорогой.', 'התוכנית טובה. עם זאת, היא יקרה מדי.', ['It’s a good plan. However, it’s too expensive.'], 'however — в начале нового предложения', ''],
      ['On the one hand it’s convenient, on the other hand it’s noisy.', 'С одной стороны удобно, с другой — шумно.', 'מצד אחד זה נוח, מצד שני זה רועש.', [], '', ''],
      ['As far as I know, he’s still abroad.', 'Насколько я знаю, он ещё за границей.', 'עד כמה שאני יודע, הוא עדיין בחו״ל.', [], '', ''],
      ['I’m not saying you’re wrong, but there’s another way to look at it.', 'Я не говорю, что ты неправ, но на это можно посмотреть иначе.', 'אני לא אומר שאתה טועה, אבל אפשר להסתכל על זה אחרת.', [], 'мягко не согласиться', 'disagreeing softly'],
      ['That’s a fair point, but what about the cost?', 'Справедливо, но как насчёт цены?', 'זאת נקודה הוגנת, אבל מה עם העלות?', ['Fair point, but what about the cost?'], '', ''],
      ['In other words, we need more time.', 'Иначе говоря, нам нужно больше времени.', 'במילים אחרות, אנחנו צריכים יותר זמן.', [], '', ''],
      ['Not only is it cheaper, but it’s also faster.', 'Это не только дешевле, но и быстрее.', 'זה לא רק זול יותר, אלא גם מהיר יותר.', ['It’s not only cheaper, it’s also faster.'], 'not only… but also — обратный порядок слов', 'inversion'],
      ['Whereas my wife loves the sea, I prefer the mountains.', 'Моя жена любит море, а я предпочитаю горы.', 'אשתי אוהבת את הים, ואילו אני מעדיף הרים.', ['My wife loves the sea, whereas I prefer the mountains.'], 'whereas — тогда как', ''],
    ],
  },
  {
    id: 'e4_idioms', level: 4, ru: 'Живая речь и идиомы', en: 'Idioms and natural speech',
    items: [
      ['It’s not my cup of tea.', 'Это не моё.', 'זה לא הקטע שלי.', [], 'not my cup of tea — не по душе', 'not something I like'],
      ['Let’s call it a day.', 'Давай на сегодня закончим.', 'בוא נסיים להיום.', ['Let’s call it a night.'], '', ''],
      ['I’m on the fence about it.', 'Я ещё не решил.', 'אני עוד מתלבט.', ['I haven’t made up my mind yet.'], 'on the fence — колеблюсь', ''],
      ['It costs an arm and a leg.', 'Это стоит бешеных денег.', 'זה עולה הון.', ['It costs a fortune.'], '', ''],
      ['Break a leg tonight!', 'Ни пуха ни пера сегодня!', 'בהצלחה הערב!', ['Good luck tonight!'], 'пожелание удачи перед выступлением', 'good luck before a show'],
      ['I’ll keep you posted.', 'Буду держать тебя в курсе.', 'אעדכן אותך.', ['I’ll keep you updated.', 'I’ll let you know.'], '', ''],
      ['It slipped my mind.', 'У меня это вылетело из головы.', 'זה פרח לי מהראש.', ['I completely forgot.'], '', ''],
      ['Don’t worry, it happens to everyone.', 'Не переживай, с кем не бывает.', 'אל תדאג, זה קורה לכולם.', ['No worries, it happens to everyone.'], '', ''],
      ['You can say that again!', 'Вот уж точно!', 'אין ספק!', ['Absolutely!', 'I totally agree!'], 'полное согласие', 'strong agreement'],
      ['Let’s play it by ear.', 'Давай по ситуации.', 'בוא נזרום.', ['Let’s see how it goes.'], 'play it by ear — решать по ходу', 'decide as you go'],
    ],
  },
  {
    id: 'e4_work', level: 4, ru: 'Работа: встречи и переговоры', en: 'Work: meetings and negotiation',
    items: [
      ['Could we reschedule the meeting for next week?', 'Можем перенести встречу на следующую неделю?', 'נוכל לדחות את הפגישה לשבוע הבא?', ['Can we move the meeting to next week?'], 'reschedule — перенести', ''],
      ['I’d like to follow up on our conversation.', 'Хочу вернуться к нашему разговору.', 'אני רוצה לחזור לשיחה שלנו.', ['I’m following up on our conversation.'], 'follow up — вернуться к теме', ''],
      ['Let me get back to you on that.', 'Я вам отвечу по этому вопросу позже.', 'אחזור אליך בנושא הזה.', ['I’ll get back to you on that.'], '', ''],
      ['What’s the deadline for this project?', 'Какой срок у этого проекта?', 'מה הדדליין של הפרויקט הזה?', ['When is the deadline for this project?'], '', ''],
      ['I’m afraid that’s not possible within this budget.', 'Боюсь, в этом бюджете это невозможно.', 'אני חושש שזה לא אפשרי במסגרת התקציב הזה.', [], 'I’m afraid — вежливо сообщить плохое', 'softens bad news'],
      ['Can you walk me through the numbers?', 'Можете пройтись со мной по цифрам?', 'תוכל לעבור איתי על המספרים?', [], 'walk through — объяснить по шагам', ''],
      ['We’re willing to offer a ten percent discount.', 'Мы готовы предложить скидку десять процентов.', 'אנחנו מוכנים להציע הנחה של עשרה אחוזים.', [], '', ''],
      ['I have a lot on my plate at the moment.', 'У меня сейчас много дел.', 'יש לי הרבה על הראש כרגע.', ['I’m really busy at the moment.'], 'on my plate — на мне (дела)', ''],
      ['Let’s touch base next week.', 'Давайте созвонимся на следующей неделе.', 'בוא נדבר בשבוע הבא.', ['Let’s catch up next week.'], '', ''],
      ['I’m applying for the position of project manager.', 'Я подаюсь на должность руководителя проекта.', 'אני מגיש מועמדות לתפקיד מנהל פרויקטים.', ['I’d like to apply for the project manager position.'], 'apply for — подаваться на', ''],
    ],
  },
];

// Краткие и полные формы засчитываются как одно и то же.
const CONTRACTIONS = [
  ['I’m', 'I am'], ['you’re', 'you are'], ['we’re', 'we are'], ['they’re', 'they are'], ['he’s', 'he is'], ['she’s', 'she is'], ['it’s', 'it is'],
  ['that’s', 'that is'], ['there’s', 'there is'], ['what’s', 'what is'], ['where’s', 'where is'],
  ['I’ve', 'I have'], ['we’ve', 'we have'], ['you’ve', 'you have'], ['I’ll', 'I will'], ['we’ll', 'we will'], ['you’ll', 'you will'], ['it’ll', 'it will'],
  ['I’d', 'I would'], ['you’d', 'you would'], ['we’d', 'we would'],
  ['don’t', 'do not'], ['doesn’t', 'does not'], ['didn’t', 'did not'], ['isn’t', 'is not'], ['aren’t', 'are not'], ['wasn’t', 'was not'],
  ['haven’t', 'have not'], ['hasn’t', 'has not'], ['hadn’t', 'had not'], ['won’t', 'will not'], ['wouldn’t', 'would not'],
  ['can’t', 'cannot'], ['couldn’t', 'could not'], ['shouldn’t', 'should not'], ['mustn’t', 'must not'], ['let’s', 'let us'],
];
export function enForms(text) {
  const t = text.replace(/'/g, '’');
  let long = t, short = t;
  for (const [a, b] of CONTRACTIONS) {
    const ra = new RegExp(`\\b${a.replace('’', '’')}(?![a-z])`, 'gi');
    const rb = new RegExp(`\\b${b}\\b`, 'gi');
    long = long.replace(ra, (m) => (m[0] === m[0].toUpperCase() ? b[0].toUpperCase() + b.slice(1) : b));
    short = short.replace(rb, (m) => (m[0] === m[0].toUpperCase() ? a[0].toUpperCase() + a.slice(1) : a));
  }
  return [...new Set([long, short])].filter((x) => x !== t);
}
