// Lab Exam question bank: 97 questions (2611CSSJ102 Web Essentials consolidated bank) with
// auto-gradable test cases. Test cases are written in a small DSL and expanded by toChecks():
//   's:<selector>|label'   selector_exists (rendered page has the element)       's3:' = at least 3
//   't:<text>'             text_contains  (visible text, case-insensitive)
//   'h:<pattern>|label'    html_contains  (source contains, case-sensitive)
//   'i:<pattern>|label'    html_contains_ci (source contains, case-insensitive)
// "p" cases are PROGRAM (source code) test cases, "o" cases are OUTPUT test cases.
const TEXT = require('./labQuestionText.json');

const BS = 'i:bootstrap|Links Bootstrap';
const DOC = 'h:<!DOCTYPE html>|Has the HTML5 doctype';
const HEAD = 's:h1, h2, h3|Has a heading';

// n: [program cases, output cases]
const X = {
  1: [['s:a[href]|Has a hyperlink', 's:img|Has an image'], ['t:college', 't:department']],
  2: [['s:h1, h2|Has an event title heading'], ['t:venue', 't:chief guest', 't:date']],
  3: [['s:table|Uses an HTML table', 's:th|Has table headers', 's4:tr|Has at least 4 rows'], ['t:total', 't:register']],
  4: [['s:nav, ul|Has a navigation menu', 's4:a[href]|Has at least 4 links', 'h:<style|Uses CSS'], ['t:home', 't:about', 't:courses', 't:contact']],
  5: [['h:<style|Uses CSS'], ['s:img|Shows product image(s)', 't:price']],
  6: [['h:<script|Includes JavaScript', 'i:console|Uses the console'], ['t:weather', 't:temperature']],
  7: [['h:<script|Includes JavaScript', 'h:function|Defines a validation function', 'i:password|Handles the password fields'], ['s:input[type=password]|Has a password field', 's:input[type=email]|Has an email field', 't:confirm password']],
  8: [['h:<script|Includes JavaScript', 's:select|Has a dropdown list', 'i:radio|Uses radio buttons', 'i:checkbox|Uses checkboxes'], ['s:input[type=radio]|Radio buttons shown', 's:input[type=checkbox]|Checkboxes shown', 's:input[type=submit], button|Has a submit button']],
  9: [['h:<script|Includes JavaScript', 'h:function|Defines a validation function'], ['t:feedback', 't:register', 't:subject', 't:faculty']],
  10: [['s:input[type=reset], button[type=reset]|Has a Reset button', 's:input[type=submit], button|Has a Submit button'], ['t:name', 't:email', 't:mobile', 't:message', 's:textarea|Has a message textarea']],
  11: [['h:<style|Uses CSS', 's:input[type=reset], button[type=reset]|Has a Reset button'], ['t:event', 't:email', 't:mobile', 't:message']],
  12: [['h:<style|Uses CSS', 'i:background|Sets background colours', 'i:border|Sets borders', 'i:padding|Uses spacing', 'i:font|Sets font properties'], ['s:input|Has input fields']],
  13: [['s:audio|Uses <audio>', 's:video|Uses <video>', 'i:controls|Adds controls'], ['s:audio[controls]|Audio has controls', 's:video[controls]|Video has controls']],
  14: [['s:audio|Uses <audio>', 's:video|Uses <video>', 'i:controls|Adds controls'], ['s:audio[controls]|Audio has controls', 's:video[controls]|Video has controls', 't:college']],
  15: [['s:header|Uses <header>', 's:nav|Uses <nav>', 's:section|Uses <section>', 's:article|Uses <article>', 's:aside|Uses <aside>', 's:footer|Uses <footer>'], []],
  16: [['s:header|Uses <header>', 's:nav|Uses <nav>', 's:section|Uses <section>', 's:article|Uses <article>', 's:aside|Uses <aside>', 's:footer|Uses <footer>'], ['t:news']],
  17: [['s:header|Uses <header>', 's:nav|Uses <nav>', 's:footer|Uses <footer>', 'h:<style|Uses CSS'], ['s3:img|Gallery has at least 3 images', 't:courses', 't:contact']],
  18: [['s:header|Uses <header>', 's:nav|Uses <nav>', 's:section|Uses <section>', 's:footer|Uses <footer>'], ['t:about', 't:courses', 't:facilities', 't:contact']],
  19: [['s:header|Uses <header>', 's:a[href]|Has hyperlinks', 's:section, article|Uses section/article'], ['t:placement', 't:company', 't:role']],
  20: [['s:nav|Has a navigation block', 's:a[href^="#"]|Uses in-page anchor links', 's:[id]|Sections have ids'], ['t:home', 't:about', 't:courses', 't:contact']],
  21: [['s:a[href]|Has links', 's:nav, ul|Has a link list'], ['t:library', 't:books', 't:membership', 't:contact']],
  22: [['i:background|Sets background colour', 'i:color|Sets text colour', 'i:font-size|Sets font size', 'i:font-family|Sets font family', 'i:text-align|Sets text alignment'], ['s:h1, h2|Has a heading', 's:p|Has paragraph text']],
  23: [['i:background|Sets background', 'i:border|Sets borders', 'i:padding|Uses spacing', 'i:font|Sets fonts'], ['s:img|Has a photograph', 't:education', 't:hobbies', 't:contact']],
  24: [['i:background|Sets background', 'i:color|Sets text colour', 'i:font|Sets font properties'], ['s:div, span, h1, p|Has a clock element']],
  25: [['i:color|Uses colours', 'i:font|Uses font styles'], ['t:menu', 's3:li, tr, p|Lists at least 3 menu items']],
  26: [['i:background|Sets backgrounds', 'i:border|Sets borders', 'i:font|Sets fonts', 'i:color|Sets text colours'], ['s2:h2, h3|Has food categories', 's3:li, tr, p|Lists menu items']],
  27: [['i:background|Sets backgrounds', 'i:color|Sets text colours', 'i:font|Sets font styles'], ['s3:blockquote, q, p, div|Shows three quotes']],
  28: [['i:font|Sets font styles', 'i:color|Sets colours', 'i:background|Sets background'], ['t:price', 's:h1, h2|Has product name heading']],
  29: [['i:border|Sets borders', 'i:background|Sets backgrounds', 'i:font|Sets fonts'], ['t:price', 's:img|Has product image']],
  30: [['s:table|Uses a table', 'i:background|Sets backgrounds', 'i:color|Sets text colours', 'i:font|Sets fonts'], ['t:monday', 't:tuesday', 's4:tr|Has several rows']],
  31: [['h:<style|Uses CSS', 'i:font|Sets fonts', 'i:color|Sets colours'], ['t:about', 't:interest', 't:activit']],
  32: [['h:<style|Uses CSS', 'i:font|Sets fonts', 'i:color|Sets colours'], ['s:img|Has an image', 't:skills', 't:career']],
  33: [['i:background|Sets background', 'i:border|Sets border', 'i:font-size|Sets font size', 'i:color|Sets text colour'], ['s:img|Has a photograph', 't:department', 't:email']],
  34: [['i:background|Sets background', 'i:color|Sets text colour', 'i:font|Sets font'], ['s:img|Has a photograph', 't:roll', 't:department']],
  35: [['i:background|Sets backgrounds', 'i:border|Sets borders', 'i:font|Sets fonts'], ['s:img|Has a cover image', 't:author', 't:review']],
  36: [['i:background|Sets backgrounds', 'i:border|Sets borders', 'i:font|Sets fonts'], ['s:img|Has a logo', 't:objectives', 't:activities', 't:membership']],
  37: [['i:color|Sets colours', 'i:font|Sets fonts'], ['s:img|Has an image', 's:h1, h2|Has headings', 't:achievement']],
  38: [['i:border-radius|Uses rounded corners', 'i:background|Sets background colours', 'i:border|Sets borders'], ['s3:div|Has three light elements']],
  39: [['i:background|Sets backgrounds', 'i:border|Sets borders', 'i:color|Sets text colours', 'i:font|Formats text'], ['t:department', 's:h2, h3|Has department headings']],
  40: [['i:background|Sets backgrounds', 'i:color|Sets text colours', 'i:font|Sets fonts'], ['t:department', 's:h1, h2|Has headings']],
  41: [['i:background|Sets backgrounds', 'i:border|Sets borders', 'i:font|Sets fonts', 'i:color|Sets text colours'], ['t:event']],
  42: [['i:padding|Uses padding', 'i:margin|Uses margin', 'i:border|Uses border', 'i:width|Uses width'], ['s3:div|Has at least 3 boxes']],
  43: [['i:padding|Uses padding', 'i:margin|Uses margin', 'i:border|Uses border'], ['t:department', 't:contact']],
  44: [['i:padding|Uses padding', 'i:margin|Uses margin', 'i:border|Uses border'], ['t:notice', 's3:div|Has three notice boxes']],
  45: [['h:<style|Uses CSS', 'i:class=|Uses a class selector target', 'i:id=|Uses an ID selector target'], ['s:h1|Has a heading', 's:p|Has paragraphs', 's:img|Has an image']],
  46: [['h:<style|Uses CSS', 'i:class=|Uses a class', 'i:id=|Uses an ID'], ['t:plastic', 's:p|Has tips text']],
  47: [['h:<style|Uses CSS', 'i:class=|Uses a class', 'i:id=|Uses an ID'], ['t:rules', 't:start']],
  48: [['h:<style|Uses CSS', 'i:class=|Uses a class', 'i:id=|Uses an ID'], ['t:bus', 't:route', 't:time']],
  49: [['h:<style|Uses CSS', 'i:class=|Uses a class', 'i:id=|Uses an ID'], ['t:emergency', 's:h1, h2|Has headings']],
  50: [['h:<style|Uses CSS', 'i:class=|Uses a class', 'i:id=|Uses an ID'], ['t:marks', 't:result']],
  51: [['h:<style|Uses CSS', 'i:class=|Uses a class', 'i:id=|Uses an ID'], ['t:lost', 't:found']],
  52: [['i:border|Sets borders', 'i:background|Uses status colours'], ['t:available', 't:occupied', 't:reserved']],
  53: [['i:grid|Uses CSS grid', 'i:border|Sets borders', 'i:border-radius|Uses rounded corners'], ['s4:img|Shows at least 4 images']],
  54: [['i:grid|Uses CSS grid'], ['s5:img|Shows at least 5 images', 's5:figcaption, p|Has captions']],
  55: [['i:grid|Uses CSS grid'], ['s4:img|Shows at least 4 images']],
  56: [['i:grid|Uses CSS grid', 'i:grid-template-columns|Defines grid columns'], ['s4:img|Shows at least 4 images']],
  57: [['i:grid|Uses a grid layout', 'i:border|Sets borders', 'i:gap|Adds spacing'], ['s4:img|Shows at least 4 images']],
  58: [['i:grid|Uses CSS grid'], ['s4:img|Shows 4 images', 't:keyboard', 't:mouse', 't:monitor', 't:printer']],
  59: [['h:<script|Includes JavaScript', 'i:document|Writes output to the page'], ['i:sum|Computes sum', 'i:difference|Computes difference', 'i:product|Computes product', 'i:quotient|Computes quotient']],
  60: [['h:<script|Includes JavaScript', 'i:typeof|Uses typeof', 'i:null|Uses null', 'i:undefined|Uses undefined'], ['i:number|Shows Number', 'i:string|Shows String', 'i:boolean|Shows Boolean']],
  61: [['h:<script|Includes JavaScript', 'i:document|Displays output'], ['i:name|Stores name', 'i:register|Stores register number', 'i:department|Stores department', 'i:marks|Stores marks']],
  62: [['h:<script|Includes JavaScript', 'i:document|Displays output'], ['i:total|Calculates total', 'i:average|Calculates average', 'i:marks|Uses marks']],
  63: [['h:<script|Includes JavaScript', 'h:{|Uses an object', 'h:[|Uses an array'], ['i:name|Stores name', 'i:department|Stores department']],
  64: [['h:<script|Includes JavaScript', 'h:{|Uses an object'], ['i:salary|Stores salary', 'i:department|Stores department', 'i:id|Stores ID']],
  65: [['h:<script|Includes JavaScript', 'h:[|Creates an array', 'i:push|Adds elements', 'i:pop|Removes elements'], ['i:document|Displays elements']],
  66: [['h:<script|Includes JavaScript', 'h:[|Uses an array'], ['i:document|Displays on the page', 'i:items|Handles shopping items']],
  67: [['h:<script|Includes JavaScript', 'i:touppercase|Uses toUpperCase()', 'i:tolowercase|Uses toLowerCase()', 'i:charat|Uses charAt()', 'i:indexof|Uses indexOf()', 'i:slice|Uses slice()'], ['i:length|Shows length']],
  68: [['h:<script|Includes JavaScript', 'i:replace|Uses replace()', 'i:charat|Extracts characters'], ['i:document|Displays results', 'i:name|Handles name']],
  69: [['h:<button|Has a button', 'i:onclick|Uses the onclick event', 'i:alert(|Uses alert()'], ['s:button|Button shown']],
  70: [['h:<script|Includes JavaScript', 'h:function|Defines a function', 'i:welcome|Builds a welcome message'], ['s:button|Has a button']],
  71: [['h:<script|Includes JavaScript', 'i:alert(|Uses alert()', 'i:.value|Reads the input value'], ['s:input|Has an input field', 's:button|Has a button']],
  72: [['h:<script|Includes JavaScript', 'i:confirm(|Uses confirm()'], ['s:button|Has a button']],
  73: [['h:<script|Includes JavaScript', 'i:style|Uses DOM styling', 'i:background|Changes background'], ['s:button|Has a button']],
  74: [['h:<script|Includes JavaScript', 'i:background|Changes background', 'i:style|Uses DOM styling'], ['s3:button|Has three buttons']],
  75: [[BS, 'i:col-|Uses grid columns', 'i:row|Uses a row'], ['s:.row|Has a Bootstrap row', 's2:[class*="col"]|Has two columns']],
  76: [[BS, 'i:navbar|Uses a navbar', 'i:col-|Uses grid columns'], ['s:header|Has header', 's:nav|Has navigation', 's:footer|Has footer']],
  77: [['i:flex|Uses Flexbox', 'i:grid|Uses Grid', 'i:@media|Has a media query', 'i:viewport|Has viewport meta'], ['s:header|Has header', 's:nav|Has navigation', 's:footer|Has footer']],
  78: [['i:flex|Uses Flexbox', 'i:@media|Has a media query', 'i:viewport|Has viewport meta'], ['s:header|Has header', 's:nav|Has navigation', 's:footer|Has footer']],
  79: [['i:grid|Uses CSS Grid', 'i:@media|Has a media query', 'i:viewport|Has viewport meta'], ['s6:[class*="card"]|Has six cards']],
  80: [['i:flex|Uses Flexbox/Grid', 'i:viewport|Has viewport meta'], ['t:skills', 't:projects', 't:contact']],
  81: [[BS, 'i:btn-primary|Primary button', 'i:btn-secondary|Secondary button', 'i:btn-success|Success button', 'i:btn-danger|Danger button', 'i:btn-warning|Warning button', 'i:btn-info|Info button', 'i:btn-outline|Outline buttons'], ['s6:.btn|At least six buttons']],
  82: [[BS, 'i:alert-success|Success alert', 'i:alert-warning|Warning alert', 'i:alert-danger|Danger alert', 'i:alert-info|Info alert', 'i:alert-dismissible|Dismissible alert'], ['s4:.alert|At least four alerts']],
  83: [[BS, 'i:modal|Uses a modal', 'i:data-bs-toggle|Opens via data-bs-toggle'], ['s:.modal-title|Modal has a title', 's:button|Has buttons']],
  84: [[BS, 'i:modal|Uses a modal', 'h:<form|Has a form'], ['s:input|Has input fields', 't:name', 't:email', 't:mobile']],
  85: [[BS, 'i:navbar|Uses a navbar', 'i:navbar-toggler|Has hamburger toggler', 'i:collapse|Collapsible menu'], ['s:nav|Has a nav', 's4:a|Has at least 4 links']],
  86: [['h:<script|Includes JavaScript', 'h:function|Defines functions', 'i:remove|Removes tasks'], ['s:input|Has a task input', 's:button|Has buttons', 's:ul, ol, div|Has a list container']],
  87: [['h:<script|Includes JavaScript', 'i:quantity|Handles quantity', 'i:total|Calculates total'], ['s:input|Has inputs', 's:select, input|Has item selection', 's:button|Has an order button']],
  88: [['h:<script|Includes JavaScript', 'i:source|Handles source', 'i:destination|Handles destination', 'i:tickets|Handles ticket count'], ['s:input|Has inputs', 's:button|Has a book button']],
  89: [['h:<script|Includes JavaScript', 'i:cart|Handles the cart'], ['s3:img|Shows product images', 's:button|Has Add to Cart buttons', 't:price']],
  90: [[BS, 'h:<script|Includes JavaScript', 'i:cart|Handles the cart'], ['s3:img|Shows product images', 's:button|Has Add to Cart buttons', 't:price']],
  91: [[BS, 'h:<script|Includes JavaScript', 'i:cart|Handles the cart', 'i:total|Calculates total'], ['s:.container|Uses a Bootstrap container', 's:button|Has buttons']],
  92: [[BS, 'i:navbar|Has a navbar', 'i:cart|Has cart section', 'i:viewport|Has viewport meta'], ['s:nav|Has navigation', 's:footer|Has footer', 's3:[class*="card"]|Has product cards']],
  93: [[BS, 'h:<script|Includes JavaScript', 'i:cart|Handles the cart', 'i:remove|Removes products'], ['s3:[class*="card"]|Has product cards', 's:button|Has buttons']],
  94: [[BS, 'h:<script|Includes JavaScript', 'i:cart|Handles the cart', 'i:total|Calculates total'], ['s:button|Has buttons', 't:total']],
  95: [[BS, 'h:<script|Includes JavaScript', 'i:search|Has search', 'i:cart|Handles the cart'], ['s:input|Has search input', 's3:[class*="card"]|Has book listings', 's:button|Has buttons']],
  96: [[BS, 'h:<script|Includes JavaScript', 'i:category|Has categories', 'i:cart|Handles the cart'], ['t:price', 's:button|Has buttons']],
  97: [[BS, 'h:<script|Includes JavaScript', 'i:checkout|Has checkout', 'i:cart|Handles the cart', 'h:<form|Has a form'], ['s:form|Has a customer form', 's:input|Has inputs', 's:button|Has buttons']]
};

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// One DSL string -> an Exam check object.
function toCheck(dsl) {
  const bar = dsl.lastIndexOf('|');
  const body = bar > 0 ? dsl.slice(0, bar) : dsl;
  const label = bar > 0 ? dsl.slice(bar + 1) : null;
  const m = /^(s\d*|t|h|i):([\s\S]*)$/.exec(body);
  if (!m) throw new Error('Bad test case: ' + dsl);
  const kind = m[1]; const val = m[2];
  if (kind[0] === 's') {
    const min = kind.length > 1 ? parseInt(kind.slice(1), 10) : 1;
    return { label: label || `Has ${val}`, type: 'selector_exists', selector: val, min_count: min };
  }
  if (kind === 't') return { label: label || `Page shows "${cap(val)}"`, type: 'text_contains', text: val, case_sensitive: false };
  if (kind === 'h') return { label: label || `Source contains ${val}`, type: 'html_contains', pattern: val };
  return { label: label || `Source mentions ${val}`, type: 'html_contains_ci', pattern: val };
}

const questions = TEXT.map((text, i) => {
  const n = i + 1;
  const [p, o] = X[n];
  const base = n <= 6 ? [DOC, 's:html > head > title|Has a <title>'] : [DOC];
  const outBase = n <= 6 ? ['s:h1, h2, h3|Has a heading', 's:p|Has paragraph text'] : [HEAD];
  return { n, text, program: [...base, ...p].map(toCheck), output: [...outBase, ...o].map(toCheck) };
});

module.exports = { questions, toCheck };
