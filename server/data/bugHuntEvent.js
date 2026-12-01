// Bug Hunt – Unit 4 JavaScript: 15 questions, 2 bugs each (30 marks). `code` is what students
// see; `solution` is only used for verification/tests and is never sent to students.
const T = (s) => s.replace(/§/g, '`').replace(/¤/g, '$').trim();
const has = (re, flags) => ({ has: re.source, flags: flags || re.flags });
const not = (re) => ({ not: re.source, flags: re.flags });
const SYN = { syntax: true };

const questions = [
  {
    title: 'Greeting Page', concept: 'JavaScript is case-sensitive',
    task: 'Clicking "Greet" should show "Hello, <name>". Nothing happens right now. Find and fix 2 bugs.',
    code: T(`
<input id="name" placeholder="Your name">
<button onclick="greet()">Greet</button>
<p id="out"></p>
<script>
function Greet() {
  var n = document.getElementById("name").value;
  document.getElementById("out").innerText = "Hello, " + N;
}
</script>`),
    solution: T(`
<input id="name" placeholder="Your name">
<button onclick="greet()">Greet</button>
<p id="out"></p>
<script>
function greet() {
  var n = document.getElementById("name").value;
  document.getElementById("out").innerText = "Hello, " + n;
}
</script>`),
    bugs: [
      { label: 'Function name and call must match (case)', alts: [[has(/function\s+greet\s*\(/)], [has(/onclick\s*=\s*["']\s*Greet\s*\(/)]] },
      { label: 'Variable name is case-sensitive', alts: [[not(/\bN\b/)]] }
    ]
  },
  {
    title: 'Add Two Numbers', concept: 'Strings vs numbers; element ids',
    task: 'Two numbers are typed in; the page should show their SUM (2 + 3 = 5, not 23). Find and fix 2 bugs.',
    code: T(`
<input id="a" type="number"> + <input id="b" type="number">
<button onclick="add()">Add</button>
<p id="result"></p>
<script>
function add() {
  var x = document.getElementById("a").value;
  var y = document.getElementById("b").value;
  document.getElementById("res").innerText = x + y;
}
</script>`),
    solution: T(`
<input id="a" type="number"> + <input id="b" type="number">
<button onclick="add()">Add</button>
<p id="result"></p>
<script>
function add() {
  var x = Number(document.getElementById("a").value);
  var y = Number(document.getElementById("b").value);
  document.getElementById("result").innerText = x + y;
}
</script>`),
    bugs: [
      { label: 'Input values are strings – convert to numbers', alts: [[has(/Number\s*\(/)], [has(/parseInt\s*\(/)], [has(/parseFloat\s*\(/)], [has(/valueAsNumber/)], [has(/=\s*\+\s*document\./)]] },
      { label: 'getElementById id must match the HTML id', alts: [[has(/getElementById\(\s*["']result["']\s*\)/)], [has(/<p[^>]*\bid\s*=\s*["']res["']/)]] }
    ]
  },
  {
    title: 'Pass / Fail Checker', concept: 'Comparison vs assignment; string literals',
    task: '50 marks or more should show Pass, otherwise Fail. Find and fix 2 bugs.',
    code: T(`
<input id="marks" type="number">
<button onclick="grade()">Check</button>
<p id="out"></p>
<script>
function grade() {
  var m = Number(document.getElementById("marks").value);
  if (m = 50) {
    document.getElementById("out").innerText = Pass;
  } else {
    document.getElementById("out").innerText = Fail;
  }
}
</script>`),
    solution: T(`
<input id="marks" type="number">
<button onclick="grade()">Check</button>
<p id="out"></p>
<script>
function grade() {
  var m = Number(document.getElementById("marks").value);
  if (m >= 50) {
    document.getElementById("out").innerText = "Pass";
  } else {
    document.getElementById("out").innerText = "Fail";
  }
}
</script>`),
    bugs: [
      { label: 'Use a comparison (>=), not assignment (=)', alts: [[not(/if\s*\(\s*\w+\s*=(?![=>])/), has(/>=\s*50|>\s*49|50\s*<=\s*m/)]] },
      { label: 'Text values must be in quotes', alts: [[not(/innerText\s*=\s*(Pass|Fail)\s*;/), has(/["'`]Pass["'`]/), has(/["'`]Fail["'`]/)]] }
    ]
  },
  {
    title: 'Age Type Check', concept: 'typeof and strict equality',
    task: 'The page shows the data type of the typed age and says "Adult" when it is 18. Find and fix 2 bugs.',
    code: T(`
<input id="age" placeholder="Age">
<button onclick="check()">Check</button>
<p id="msg"></p>
<script>
function check() {
  var age = document.getElementById("age").value;
  var t = Typeof age;
  var r = (age === 18) ? "Adult" : "Not 18";
  document.getElementById("msg").innerText = t + " - " + r;
}
</script>`),
    solution: T(`
<input id="age" placeholder="Age">
<button onclick="check()">Check</button>
<p id="msg"></p>
<script>
function check() {
  var age = Number(document.getElementById("age").value);
  var t = typeof age;
  var r = (age === 18) ? "Adult" : "Not 18";
  document.getElementById("msg").innerText = t + " - " + r;
}
</script>`),
    bugs: [
      { label: 'typeof is lowercase', alts: [[not(/\bTypeof\b/), has(/\btypeof\b/)]] },
      { label: 'String "18" never === number 18', alts: [[has(/Number\s*\(|parseInt\s*\(|parseFloat\s*\(|valueAsNumber/)], [has(/age\s*==(?!=)\s*18/), not(/age\s*===\s*18/)], [has(/age\s*>=\s*18/), not(/age\s*===\s*18/)]] }
    ]
  },
  {
    title: 'Shopping List', concept: 'Array methods and properties',
    task: 'Each click should add the typed item and show how many items there are. Find and fix 2 bugs.',
    code: T(`
<input id="item" placeholder="Item">
<button onclick="addItem()">Add</button>
<p id="count"></p>
<script>
var items = [];
function addItem() {
  var v = document.getElementById("item").value;
  items.add(v);
  document.getElementById("count").innerText = "Items: " + items.length();
}
</script>`),
    solution: T(`
<input id="item" placeholder="Item">
<button onclick="addItem()">Add</button>
<p id="count"></p>
<script>
var items = [];
function addItem() {
  var v = document.getElementById("item").value;
  items.push(v);
  document.getElementById("count").innerText = "Items: " + items.length;
}
</script>`),
    bugs: [
      { label: 'Arrays have push(), not add()', alts: [[has(/items\.(push|unshift)\s*\(/), not(/items\.add\s*\(/)], [has(/items\[\s*items\.length\s*\]\s*=/), not(/items\.add\s*\(/)]] },
      { label: 'length is a property, not a function', alts: [[not(/\.length\s*\(/)]] }
    ]
  },
  {
    title: 'Sum of 1 to 5', concept: 'Loops and const',
    task: 'The button should show 15 (1+2+3+4+5). Find and fix 2 bugs.',
    code: T(`
<button onclick="sum()">Sum 1 to 5</button>
<p id="out"></p>
<script>
function sum() {
  const total = 0;
  for (var i = 1; i <= 5; i--) {
    total += i;
  }
  document.getElementById("out").innerText = total;
}
</script>`),
    solution: T(`
<button onclick="sum()">Sum 1 to 5</button>
<p id="out"></p>
<script>
function sum() {
  let total = 0;
  for (var i = 1; i <= 5; i++) {
    total += i;
  }
  document.getElementById("out").innerText = total;
}
</script>`),
    bugs: [
      { label: 'Loop counter must go up (infinite loop)', alts: [[not(/\bi--|--i\b|i\s*-=/), has(/\bi\+\+|\+\+i\b|i\s*\+=\s*1|i\s*=\s*i\s*\+\s*1/)]] },
      { label: 'const cannot be reassigned', alts: [[not(/\bconst\s+total\b/), has(/\b(let|var)\s+total\b/)]] }
    ]
  },
  {
    title: 'Even or Odd', concept: 'return values and comparison operators',
    task: 'The page should say Even or Odd for the typed number. Find and fix 2 bugs in isEven().',
    code: T(`
<input id="num" type="number">
<button onclick="show()">Check</button>
<p id="out"></p>
<script>
function isEven(n) {
  n % 2 = 0;
}
function show() {
  var n = Number(document.getElementById("num").value);
  document.getElementById("out").innerText = isEven(n) ? "Even" : "Odd";
}
</script>`),
    solution: T(`
<input id="num" type="number">
<button onclick="show()">Check</button>
<p id="out"></p>
<script>
function isEven(n) {
  return n % 2 === 0;
}
function show() {
  var n = Number(document.getElementById("num").value);
  document.getElementById("out").innerText = isEven(n) ? "Even" : "Odd";
}
</script>`),
    bugs: [
      { label: 'Function must return its result', alts: [[has(/return[^;}]*%\s*2/), SYN]] },
      { label: 'Compare with === (or ==), not =', alts: [[has(/%\s*2\s*===?\s*0/), SYN], [has(/!\s*\(?\s*n\s*%\s*2/), SYN]] }
    ]
  },
  {
    title: 'Bigger Text', concept: 'DOM ids and style property names',
    task: 'Clicking the button should make the text 30px. Find and fix 2 bugs.',
    code: T(`
<p id="msg">Hello LMS</p>
<button onclick="big()">Bigger</button>
<script>
function big() {
  var p = document.getElementById("message");
  p.style.font-size = "30px";
}
</script>`),
    solution: T(`
<p id="msg">Hello LMS</p>
<button onclick="big()">Bigger</button>
<script>
function big() {
  var p = document.getElementById("msg");
  p.style.fontSize = "30px";
}
</script>`),
    bugs: [
      { label: 'getElementById id must match the HTML id', alts: [[has(/getElementById\(\s*["']msg["']\s*\)/)], [has(/<p[^>]*\bid\s*=\s*["']message["']/)]] },
      { label: 'CSS font-size is fontSize in JavaScript', alts: [[not(/style\.font-size/), has(/style\.fontSize|style\[\s*["']font-size["']\s*\]|style\.setProperty\(\s*["']font-size/)]] }
    ]
  },
  {
    title: 'Click Counter', concept: 'Event listeners',
    task: 'Each click on the button should add 1 to the counter. Find and fix 2 bugs.',
    code: T(`
<button id="btn">Click me</button>
<p id="n">0</p>
<script>
var c = 0;
function inc() {
  c++;
  document.getElementById("n").innerText = c;
}
document.getElementById("btn").addEventListener("onclick", inc());
</script>`),
    solution: T(`
<button id="btn">Click me</button>
<p id="n">0</p>
<script>
var c = 0;
function inc() {
  c++;
  document.getElementById("n").innerText = c;
}
document.getElementById("btn").addEventListener("click", inc);
</script>`),
    bugs: [
      { label: 'Event name is "click", not "onclick"', alts: [[has(/addEventListener\(\s*["']click["']/)], [has(/\.onclick\s*=\s*(inc\b|function|\()/)], [has(/onclick\s*=\s*["']\s*inc\s*\(\s*\)/)]] },
      { label: 'Pass the function; do not call it immediately', alts: [[not(/addEventListener\([^,]+,\s*inc\s*\(\s*\)/), not(/\.onclick\s*=\s*inc\s*\(\s*\)/), has(/addEventListener\([^,]+,\s*(inc\b|function|\()|\.onclick\s*=|onclick\s*=\s*["']\s*inc\s*\(/)]] }
    ]
  },
  {
    title: 'Class Average', concept: 'Loop boundaries and syntax',
    task: 'Show the average of the three marks (should be 80). Find and fix 2 bugs.',
    code: T(`
<button onclick="avg()">Average</button>
<p id="out"></p>
<script>
function avg() {
  var marks = [70, 80, 90];
  var sum = 0;
  for (var i = 0; i <= marks.length; i++) {
    sum += marks[i];
  }
  document.getElementById("out").innerText = "Average: " + (sum / marks.length;
}
</script>`),
    solution: T(`
<button onclick="avg()">Average</button>
<p id="out"></p>
<script>
function avg() {
  var marks = [70, 80, 90];
  var sum = 0;
  for (var i = 0; i < marks.length; i++) {
    sum += marks[i];
  }
  document.getElementById("out").innerText = "Average: " + (sum / marks.length);
}
</script>`),
    bugs: [
      { label: 'Off-by-one: i must stay below length', alts: [[has(/i\s*<\s*marks\.length/)], [has(/i\s*<=\s*marks\.length\s*-\s*1/)], [has(/i\s*<=\s*2\b/)], [has(/for\s*\(\s*(var|let|const)\s+\w+\s+of\s+marks/)], [has(/marks\.(forEach|reduce)\s*\(/)]] },
      { label: 'Missing closing bracket (syntax error)', alts: [[SYN]] }
    ]
  },
  {
    title: 'Welcome Message', concept: 'Template literals; property names',
    task: 'Show "<name> joined in 2026" using a template string. Find and fix 2 bugs.',
    code: T(`
<input id="nm" placeholder="Name">
<button onclick="hi()">Show</button>
<p id="out"></p>
<script>
function hi() {
  var name = document.getElementById("nm").Value;
  var year = 2026;
  document.getElementById("out").innerText = '¤{name} joined in ¤{year}';
}
</script>`),
    solution: T(`
<input id="nm" placeholder="Name">
<button onclick="hi()">Show</button>
<p id="out"></p>
<script>
function hi() {
  var name = document.getElementById("nm").value;
  var year = 2026;
  document.getElementById("out").innerText = §¤{name} joined in ¤{year}§;
}
</script>`),
    bugs: [
      { label: 'Template strings need backticks, not quotes', alts: [[has(/`[^`]*\$\{\s*name\s*\}[^`]*`/), not(/['"]\$\{/)], [has(/["']\s*\+\s*name\b/), not(/['"]\$\{/)]] },
      { label: 'The property is .value (lowercase)', alts: [[not(/\.Value\b/), has(/\.value\b/)]] }
    ]
  },
  {
    title: 'Text Length', concept: 'Calling functions from HTML; input value',
    task: 'Clicking the button should show how many characters were typed. Find and fix 2 bugs.',
    code: T(`
<input id="t" placeholder="Type something">
<button onclick="check">Count</button>
<p id="out"></p>
<script>
function check() {
  var len = document.getElementById("t").length;
  document.getElementById("out").innerText = "Length: " + len;
}
</script>`),
    solution: T(`
<input id="t" placeholder="Type something">
<button onclick="check()">Count</button>
<p id="out"></p>
<script>
function check() {
  var len = document.getElementById("t").value.length;
  document.getElementById("out").innerText = "Length: " + len;
}
</script>`),
    bugs: [
      { label: 'onclick must call the function: check()', alts: [[has(/onclick\s*=\s*["']\s*check\s*\(\s*\)/)], [has(/addEventListener\(\s*["']click["']\s*,\s*check\b/)], [has(/\.onclick\s*=\s*check\b/)]] },
      { label: 'Length of the typed text: .value.length', alts: [[has(/\)\.value\.length/)], [has(/\)\.value\b/), has(/[A-Za-z_]\w*\.length\b/), not(/\)\.length\b/)]] }
    ]
  },
  {
    title: 'Wallet Balance', concept: 'Compound assignment operators',
    task: 'Spend should reduce the balance by 10 and Earn should increase it by 10. Find and fix 2 bugs.',
    code: T(`
<p id="bal">100</p>
<button onclick="spend()">Spend 10</button>
<button onclick="earn()">Earn 10</button>
<script>
var balance = 100;
function show() { document.getElementById("bal").innerText = balance; }
function spend() { balance =- 10; show(); }
function earn() { balance =+ 10; show(); }
</script>`),
    solution: T(`
<p id="bal">100</p>
<button onclick="spend()">Spend 10</button>
<button onclick="earn()">Earn 10</button>
<script>
var balance = 100;
function show() { document.getElementById("bal").innerText = balance; }
function spend() { balance -= 10; show(); }
function earn() { balance += 10; show(); }
</script>`),
    bugs: [
      { label: 'spend(): use -= (not =-)', alts: [[has(/function\s+spend\s*\(\s*\)\s*\{[^}]*balance\s*(-=\s*10|=\s*balance\s*-\s*10)/)]] },
      { label: 'earn(): use += (not =+)', alts: [[has(/function\s+earn\s*\(\s*\)\s*\{[^}]*balance\s*(\+=\s*10|=\s*balance\s*\+\s*10)/)]] }
    ]
  },
  {
    title: 'Course List', concept: 'Block scope and spelling',
    task: 'Show "HTML CSS JS" in the page. Find and fix 2 bugs.',
    code: T(`
<button onclick="listAll()">List</button>
<p id="out"></p>
<script>
function listAll() {
  var list = ["HTML", "CSS", "JS"];
  var text = "";
  for (let i = 0; i < list.lenght; i++) {
    let item = list[i];
    text += item + " ";
  }
  document.getElementById("out").innerText = text + item;
}
</script>`),
    solution: T(`
<button onclick="listAll()">List</button>
<p id="out"></p>
<script>
function listAll() {
  var list = ["HTML", "CSS", "JS"];
  var text = "";
  for (let i = 0; i < list.length; i++) {
    let item = list[i];
    text += item + " ";
  }
  document.getElementById("out").innerText = text;
}
</script>`),
    bugs: [
      { label: 'Spelling: length', alts: [[not(/\.lenght\b/)]] },
      { label: 'let variable is not visible outside its block', alts: [[not(/innerText\s*=\s*text\s*\+\s*item/)], [has(/\bvar\s+item\b/)]] }
    ]
  },
  {
    title: 'Paint the Notes', concept: 'Selecting many elements; string values',
    task: 'Clicking Paint should turn every .note red. Find and fix 2 bugs.',
    code: T(`
<p class="note">One</p>
<p class="note">Two</p>
<button onclick="paint()">Paint</button>
<script>
function paint() {
  var notes = document.querySelector(".note");
  for (var i = 0; i < notes.length; i++) {
    notes[i].style.color = red;
  }
}
</script>`),
    solution: T(`
<p class="note">One</p>
<p class="note">Two</p>
<button onclick="paint()">Paint</button>
<script>
function paint() {
  var notes = document.querySelectorAll(".note");
  for (var i = 0; i < notes.length; i++) {
    notes[i].style.color = "red";
  }
}
</script>`),
    bugs: [
      { label: 'Need ALL matching elements (querySelectorAll)', alts: [[has(/querySelectorAll\s*\(|getElementsByClassName\s*\(/)]] },
      { label: 'Colour value must be a quoted string', alts: [[has(/style\.color\s*=\s*["'`][^"'`]+["'`]/), not(/style\.color\s*=\s*red\b/)], [has(/setProperty\s*\(\s*["']color["']\s*,\s*["'][^"']+["']/)]] }
    ]
  }
];

module.exports = {
  title: 'Bug Hunt – Unit 4 JavaScript',
  type: 'bughunt',
  description: 'Each question is a small web page with 2 bugs. Fix the code in the editor so the page works as described. 15 questions, 2 marks each (1 per bug), 30 marks in total. Submit once when you are done – you get your result immediately.',
  time_limit_minutes: 60,
  questions
};
