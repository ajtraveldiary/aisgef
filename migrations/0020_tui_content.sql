-- Text for the TUI page (Trade Union International). Only replaces the placeholder from 0019, so an admin's
-- own edits in Admin → Pages are never overwritten. The last box stays a placeholder for the federation's own details.
UPDATE pages SET
  intro_en = 'AISGEF''s link with the world trade union movement: the Trade Union International for public services, part of the World Federation of Trade Unions.',
  intro_hi = 'विश्व ट्रेड यूनियन आंदोलन से AISGEF का जुड़ाव: लोक सेवाओं की ट्रेड यूनियन इंटरनेशनल, जो वर्ल्ड फ़ेडरेशन ऑफ़ ट्रेड यूनियन्स का हिस्सा है।',
  body_en = '<h2>What the TUI is</h2>'
    || '<p>The World Federation of Trade Unions (WFTU), founded in 1945, brings together trade unions from across the world. Its unions are grouped by sector into Trade Union Internationals, or TUIs. The TUI for Public Services and Allied unites the unions of government and public-sector employees from many countries.</p>'
    || '<h2>Why it matters to state government employees</h2>'
    || '<p>What state government employees face in India, from the end of the guaranteed pension to contract and outsourced work in place of regular posts and the cutting and privatising of public services, is being done to public servants in many other countries too. Through the TUI, public-service unions share their experience, support each other''s struggles and act together on common days of action.</p>'
    || '<h2>AISGEF and the TUI</h2>'
    || '<p>AISGEF has been part of the TUI for public employees for decades. It takes the demands of India''s state government employees to the international trade union movement, and brings the solidarity of workers abroad back home.</p>'
    || '<h2>What we stand for together</h2>'
    || '<ul><li>Public services for all, run by the public sector and not for profit.</li>'
    || '<li>Permanent jobs through regular recruitment, not contract work and outsourcing.</li>'
    || '<li>A guaranteed pension and social security for every worker.</li>'
    || '<li>The right of public employees to organise, to bargain collectively and to strike.</li>'
    || '<li>Peace, and solidarity with working people in every country.</li></ul>'
    || '<p class="placeholder">To be added by the federation: AISGEF''s representatives in the TUI, recent TUI congresses and meetings, and joint statements.</p>',
  body_hi = '<h2>टीयूआई क्या है</h2>'
    || '<p>वर्ल्ड फ़ेडरेशन ऑफ़ ट्रेड यूनियन्स (WFTU) की स्थापना 1945 में हुई थी। यह दुनिया भर की ट्रेड यूनियनों को एक साथ लाता है। इसकी यूनियनें क्षेत्र के अनुसार ट्रेड यूनियन इंटरनेशनल (टीयूआई) में संगठित हैं। लोक सेवाओं की टीयूआई (TUI Public Services and Allied) अनेक देशों के सरकारी और सार्वजनिक क्षेत्र के कर्मचारियों की यूनियनों को एकजुट करती है।</p>'
    || '<h2>राज्य सरकारी कर्मचारियों के लिए इसका महत्व</h2>'
    || '<p>भारत में राज्य सरकारी कर्मचारी जिन हमलों का सामना कर रहे हैं, जैसे गारंटीशुदा पेंशन का अंत, नियमित पदों की जगह ठेका और आउटसोर्सिंग, और लोक सेवाओं में कटौती और निजीकरण, वही कई दूसरे देशों के लोक सेवकों के साथ भी हो रहा है। टीयूआई के ज़रिए लोक सेवा यूनियनें अपने अनुभव साझा करती हैं, एक-दूसरे के संघर्षों का साथ देती हैं और साझा कार्रवाई दिवसों पर मिलकर आवाज़ उठाती हैं।</p>'
    || '<h2>AISGEF और टीयूआई</h2>'
    || '<p>AISGEF दशकों से सरकारी कर्मचारियों की टीयूआई का हिस्सा है। यह भारत के राज्य सरकारी कर्मचारियों की माँगों को अंतरराष्ट्रीय ट्रेड यूनियन आंदोलन तक पहुँचाता है, और दूसरे देशों के मज़दूरों की एकजुटता यहाँ तक लाता है।</p>'
    || '<h2>हम मिलकर किसके लिए खड़े हैं</h2>'
    || '<ul><li>सबके लिए लोक सेवाएँ, जिन्हें सार्वजनिक क्षेत्र चलाए, मुनाफ़े के लिए नहीं।</li>'
    || '<li>नियमित भर्ती से स्थायी नौकरियाँ, ठेका और आउटसोर्सिंग नहीं।</li>'
    || '<li>हर कर्मचारी के लिए गारंटीशुदा पेंशन और सामाजिक सुरक्षा।</li>'
    || '<li>सरकारी कर्मचारियों को संगठित होने, सामूहिक सौदेबाज़ी करने और हड़ताल करने का अधिकार।</li>'
    || '<li>शांति, और हर देश के मेहनतकशों के साथ एकजुटता।</li></ul>'
    || '<p class="placeholder">महासंघ द्वारा जोड़ा जाना है: टीयूआई में AISGEF के प्रतिनिधि, टीयूआई के हाल के सम्मेलन और बैठकें, और संयुक्त वक्तव्य।</p>',
  updated_at = datetime('now'),
  updated_by = 'migration 0020'
WHERE slug = 'tui' AND instr(body_en, 'Placeholder: what the Trade Union International is') > 0;
