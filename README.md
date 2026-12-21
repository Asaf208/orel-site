# OREL PROTEIN DESSERTS - העלאת האתר לאוויר

## קבצים
- `index.html`, `menu.html`, `shop.html`, `cart.html`, `checkout.html`, `confirm.html`, `error.html`, `account.html`, `admin.html` - דפי האתר
- `styles.css`, `common.js` - עיצוב וקוד משותף
- `img/` - תמונות (לוגו ועלון)
- `Code.gs` - השרת (נכנס ל-Google Apps Script, **לא** לאתר הציבורי)

## שלב 1: שרת (Google Apps Script)
1. פתחו את הגיליון של העסק: תוספים (Extensions) > Apps Script.
2. מחקו את הקוד הקיים והדביקו את כל `Code.gs`. שמרו.
3. הגדרות (Project Settings) > Script Properties > הוסיפו: `ADMIN_PASSWORD` עם סיסמת הניהול שלכם.
4. פריסה (Deploy) > ניהול פריסות (Manage deployments) > עריכה > גרסה חדשה > פריסה.
   בהגדרות הפריסה: Execute as = Me, Who has access = Anyone.
5. העתיקו את כתובת ה-Web app (מסתיימת ב-`/exec`).

## שלב 2: חיבור האתר לשרת
1. פתחו את `common.js` ומצאו את השורה:
   `const API = 'PASTE_APPS_SCRIPT_URL_HERE';`
2. החליפו את הטקסט בכתובת מהשלב הקודם (בתוך גרשיים).
3. שמרו.

## שלב 3: העלאה ל-GitHub Pages (חינם)
1. היכנסו ל-github.com והתחברו (או צרו חשבון).
2. צרו Repository חדש בשם `orel-site` ובחרו **Public** (ב-GitHub Pages בחינם, הריפו חייב להיות ציבורי).
3. לחצו Add file > Upload files וגררו לשם את **כל הקבצים מלבד `Code.gs`** (כולל תיקיית `img`). לחצו Commit changes.
4. Settings > Pages > Source: Deploy from a branch > Branch: `main` / `(root)` > Save.
5. לאחר כדקה יופיע הקישור: `https://<שם-המשתמש>.github.io/orel-site/`

## שלב 4: עדכונים בעתיד
- לכל שינוי בעמודים: ב-GitHub לחצו על הקובץ > עיפרון (Edit) > שמרו (Commit). האתר מתעדכן תוך דקה.
- לשינוי בשרת (מחירים, מוצרים, משלוח): עדכנו את `Code.gs` ב-Apps Script ופרסמו גרסה חדשה (שלב 1, סעיף 4). כתובת ה-Web app לא משתנה.
- לשינוי מחירים ומוצרים: נמצאים ב-`Code.gs` (MENU, DELIVERY_FEE) ו-`common.js` לא צריך לשנות.

## מה לבדוק לפני פרסום
- סיסמת הניהול מוגדרת ב-Script Properties ולא נכתבה באתר.
- אלרגנים לכדורי השוקולד עדיין מסומנים "[לאשר מול המתכון]".
- פרטי העסק המשפטיים (מספר עוסק, כתובת) ומדיניות הביטול הם טיוטה. יש לאשר אותם לפני פרסום.
- לבדוק הזמנה אמיתית מקצה לקצה: הזמנה, סימון "שולם" בניהול, ודף אישור.

## הערות
- תשלום בביט מתבצע ידנית. העסק מסמן את ההזמנה כשולמה לאחר קבלת התשלום.
- שליחת מיילים דורשת הרשאה ל-MailApp בפעם הראשונה, ויש מכסה יומית של Google.
