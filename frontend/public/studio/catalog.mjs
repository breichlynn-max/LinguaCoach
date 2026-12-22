// Original beginner curriculum. Each row is an English meaning followed by translations.
export const languages = {
  French: { code: 'fr-FR', native: 'Français', flag: 'FR' },
  Spanish: { code: 'es-ES', native: 'Español', flag: 'ES' },
  German: { code: 'de-DE', native: 'Deutsch', flag: 'DE' },
  Arabic: { code: 'ar-LB', native: 'العربية', flag: 'AR' },
  English: { code: 'en-US', native: 'English', flag: 'EN' }
};
export const units = [
 { id:'hello', title:'First steps', icon:'✦', description:'Greetings and introductions', rows:[
 ['Hello','Bonjour','Hola','Hallo','مرحبًا'],
 ['Good evening','Bonsoir','Buenas tardes','Guten Abend','مساء الخير'],
 ['Thank you','Merci','Gracias','Danke','شكرًا'],
 ['My name is Lina','Je m’appelle Lina','Me llamo Lina','Ich heiße Lina','اسمي لينا'],
 ['See you tomorrow','À demain','Hasta mañana','Bis morgen','إلى الغد'] ] },
 { id:'cafe', title:'At the café', icon:'☕', description:'Order confidently and politely', rows:[
 ['A coffee, please','Un café, s’il vous plaît','Un café, por favor','Einen Kaffee, bitte','قهوة من فضلك'],
 ['I would like water','Je voudrais de l’eau','Quisiera agua','Ich möchte Wasser','أريد ماءً'],
 ['The bill, please','L’addition, s’il vous plaît','La cuenta, por favor','Die Rechnung, bitte','الحساب من فضلك'],
 ['How much is it?','Combien ça coûte ?','¿Cuánto cuesta?','Wie viel kostet das?','كم سعره؟'],
 ['It is delicious','C’est délicieux','Está delicioso','Es ist lecker','إنه لذيذ'] ] },
 { id:'travel', title:'Find your way', icon:'↗', description:'Directions and transport', rows:[
 ['Where is the station?','Où est la gare ?','¿Dónde está la estación?','Wo ist der Bahnhof?','أين المحطة؟'],
 ['Turn left','Tournez à gauche','Gire a la izquierda','Biegen Sie links ab','انعطف يسارًا'],
 ['Go straight ahead','Allez tout droit','Siga recto','Gehen Sie geradeaus','اذهب إلى الأمام مباشرة'],
 ['One ticket, please','Un billet, s’il vous plaît','Un billete, por favor','Eine Fahrkarte, bitte','تذكرة واحدة من فضلك'],
 ['I am lost','Je suis perdu','Estoy perdido','Ich habe mich verlaufen','لقد ضللت الطريق'] ] },
 { id:'hotel', title:'Check in', icon:'⌂', description:'Hotels and everyday requests', rows:[
 ['I have a reservation','J’ai une réservation','Tengo una reserva','Ich habe eine Reservierung','لدي حجز'],
 ['Where is my room?','Où est ma chambre ?','¿Dónde está mi habitación?','Wo ist mein Zimmer?','أين غرفتي؟'],
 ['I need a towel','J’ai besoin d’une serviette','Necesito una toalla','Ich brauche ein Handtuch','أحتاج إلى منشفة'],
 ['Is breakfast included?','Le petit-déjeuner est-il compris ?','¿Está incluido el desayuno?','Ist das Frühstück inbegriffen?','هل الإفطار مشمول؟'],
 ['Can you help me?','Pouvez-vous m’aider ?','¿Puede ayudarme?','Können Sie mir helfen?','هل يمكنك مساعدتي؟'] ] },
 { id:'daily', title:'Everyday life', icon:'◷', description:'Talk about yourself and your plans', rows:[
 ['I work today','Je travaille aujourd’hui','Trabajo hoy','Ich arbeite heute','أعمل اليوم'],
 ['I like music','J’aime la musique','Me gusta la música','Ich mag Musik','أحب الموسيقى'],
 ['I am learning a language','J’apprends une langue','Estoy aprendiendo un idioma','Ich lerne eine Sprache','أتعلم لغة'],
 ['I have free time','J’ai du temps libre','Tengo tiempo libre','Ich habe Freizeit','لدي وقت فراغ'],
 ['See you later','À plus tard','Hasta luego','Bis später','أراك لاحقًا'] ] }
,
 { id:'shopping', title:'Market day', icon:'◈', description:'Shop, ask prices and sizes', rows:[
 ['I am looking for a gift','Je cherche un cadeau','Busco un regalo','Ich suche ein Geschenk','أبحث عن هدية'],
 ['Do you have a smaller size?','Avez-vous une taille plus petite ?','¿Tiene una talla más pequeña?','Haben Sie eine kleinere Größe?','هل لديكم مقاس أصغر؟'],
 ['Can I pay by card?','Puis-je payer par carte ?','¿Puedo pagar con tarjeta?','Kann ich mit Karte bezahlen?','هل يمكنني الدفع بالبطاقة؟'],
 ['It is too expensive','C’est trop cher','Es demasiado caro','Das ist zu teuer','إنه غالٍ جدًا'],
 ['I will take it','Je le prends','Me lo llevo','Ich nehme es','سآخذه'] ] },
 { id:'time', title:'Make plans', icon:'◷', description:'Dates, time and invitations', rows:[
 ['What time is it?','Quelle heure est-il ?','¿Qué hora es?','Wie spät ist es?','كم الساعة؟'],
 ['Are you free tomorrow?','Es-tu libre demain ?','¿Estás libre mañana?','Hast du morgen Zeit?','هل أنت متفرغ غدًا؟'],
 ['Let us meet at six','Retrouvons-nous à six heures','Quedemos a las seis','Treffen wir uns um sechs','لنلتقِ في السادسة'],
 ['I will be there','Je serai là','Estaré allí','Ich werde da sein','سأكون هناك'],
 ['See you on Monday','À lundi','Hasta el lunes','Bis Montag','أراك يوم الاثنين'] ] },
 { id:'help', title:'Ask for help', icon:'✚', description:'Essential phrases for unexpected situations', rows:[
 ['I do not understand','Je ne comprends pas','No entiendo','Ich verstehe nicht','لا أفهم'],
 ['Could you repeat that?','Pourriez-vous répéter ?','¿Podría repetirlo?','Könnten Sie das wiederholen?','هل يمكنك أن تكرر ذلك؟'],
 ['Please speak slowly','Parlez lentement, s’il vous plaît','Hable despacio, por favor','Sprechen Sie bitte langsam','تحدث ببطء من فضلك'],
 ['I need help','J’ai besoin d’aide','Necesito ayuda','Ich brauche Hilfe','أحتاج إلى مساعدة'],
 ['Where is the pharmacy?','Où est la pharmacie ?','¿Dónde está la farmacia?','Wo ist die Apotheke?','أين الصيدلية؟'] ] },
 { id:'friends', title:'New friends', icon:'☀', description:'Get to know someone', rows:[
 ['Where are you from?','D’où viens-tu ?','¿De dónde eres?','Woher kommst du?','من أين أنت؟'],
 ['What do you like to do?','Qu’aimes-tu faire ?','¿Qué te gusta hacer?','Was machst du gerne?','ماذا تحب أن تفعل؟'],
 ['I like traveling','J’aime voyager','Me gusta viajar','Ich reise gerne','أحب السفر'],
 ['Nice to meet you','Enchanté de te rencontrer','Encantado de conocerte','Schön, dich kennenzulernen','تشرفت بلقائك'],
 ['Let us stay in touch','Restons en contact','Sigamos en contacto','Bleiben wir in Kontakt','لنبقَ على تواصل'] ] },
 { id:'work', title:'At work', icon:'▣', description:'Simple professional communication', rows:[
 ['I have a meeting','J’ai une réunion','Tengo una reunión','Ich habe eine Besprechung','لدي اجتماع'],
 ['Can you send me an email?','Peux-tu m’envoyer un e-mail ?','¿Puedes enviarme un correo?','Kannst du mir eine E-Mail schicken?','هل يمكنك إرسال بريد إلكتروني إليّ؟'],
 ['I have a question','J’ai une question','Tengo una pregunta','Ich habe eine Frage','لدي سؤال'],
 ['Thank you for your help','Merci pour ton aide','Gracias por tu ayuda','Danke für deine Hilfe','شكرًا لمساعدتك'],
 ['I will finish it today','Je le terminerai aujourd’hui','Lo terminaré hoy','Ich werde es heute fertigstellen','سأنهيه اليوم'] ] }
];
// English course is taught from French, so source and target never match.
const columns={English:0,French:1,Spanish:2,German:3,Arabic:4};
export function phrases(language, unit) {
 const target=columns[language] ?? 1, source=target===0?1:0;
 return unit.rows.map((r,i)=>({id:unit.id+'-'+i, meaning:r[source], text:r[target]}));
}
