"""Checks the loop limit and error clues. Run: python tests/test_teaching.py"""
import contextlib
import io
import re
import sys
from pathlib import Path

from IPython.core.interactiveshell import InteractiveShell

shell = InteractiveShell.instance()
shown = []
shell._showtraceback = lambda etype, evalue, stb: shown.append("\n".join(stb))
code = (Path(__file__).parent.parent / "server" / "static" / "teaching.py").read_text(encoding="utf-8")
assert shell.run_cell(code, silent=True).success

# (code, text that must appear in the report)
ERRORS = [
    ("a = 1\nif a ____ [1]:\n    pass", ["line 2", "Replace every ____"]),
    ("while True:\n    pass", ["line 1", "ran 20 times", "while True:"]),
    ("# loop limit: 50\nwhile True:\n    pass", ["line 2", "ran 50 times"]),
    ("def go():\n    while True:\n        pass\ngo()", ["line 2, inside the function go()", "ran 20 times"]),
    ("if 1 == 1\n    print('a')", ["line 1", "colon missing"]),
    ("print('a'", ["bracket ( but never closed"]),
    ("print('a'))", ["closing bracket )"]),
    ("print('a)", ["speech mark"]),
    ("print 'a'", ["print needs brackets"]),
    ("x = 1\nif x = 1:\n    print(x)", ["line 2", "stores a value"]),
    ("for i in range(3):\nprint(i)", ["line 2", "indented line after your for"]),
    ("x = 1\n  y = 2", ["shouldn't be"]),
    ("x = 1\nif x == 2:\n    pass\nelse if x == 1:\n    pass", ["single word for else if"]),
    ("x = 1\nif x == 2:\n    pass\nelse x == 1:\n    pass", ["else never has a condition"]),
    ("whlie True:\n    pass", ["Did you mean while?"]),
    ("5 = x", ["wrong way round"]),
    ("2nd = 1", ["can't start with a number"]),
    ("Print('a')", ["Did you mean print?"]),
    ("score = 1\nprint(scroe)", ["line 2", "Did you mean score?"]),
    ("print(zzqqx)", ["know what zzqqx is", "speech marks"]),
    ("print('a' + 1)", ["join text"]),
    ("print(1 + '1')", ["input() always gives you text"]),
    ("if '5' > 3:\n    pass", ["compare text with a number"]),
    ("for i in 5:\n    pass", ["use range()"]),
    ("n = 5\nprint(2(n))", ["isn't a function"]),
    ("def add(a, b):\n    return a + b\nadd(1)", ["line 3", "add() needs more values"]),
    ("int('cat')", ["couldn't turn 'cat'"]),
    ("print(1 / 0)", ["divide by zero"]),
    ("s = [3, 5]\nprint(s[2])", ["line 2", "no item at that position", "IndexError: list index out of range"]),
    ("d = {'a': 1}\nd['b']", ["key 'b'"]),
    ("[1].push(2)", ["anything called push"]),
    ("import tkintre", ["module called tkintre"]),
    ("def f():\n    f()\nf()", ["kept calling itself"]),
    ("raise RuntimeError('odd')", ["Something went wrong", "RuntimeError: odd"]),
]

# (code, exact printed output): these must run with no error
WORKS = [
    ("n = 0\nwhile n < 20:\n    n += 1\nprint(n)", "20\n"),
    ("# Loop limit: 100\nn = 0\nwhile n < 100:\n    n += 1\nprint(n)", "100\n"),
    ("t = 0\na = 0\nwhile a < 15:\n    a += 1\n    b = 0\n    while b < 15:\n        b += 1\n        t += 1\nprint(t)", "225\n"),
    ("n = 0\nwhile n < 2:\n    n += 1\nelse:\n    print('done')", "done\n"),
    ("n = 0\nwhile True:\n    n += 1\n    if n == 5:\n        break\nprint(n)", "5\n"),
    ("print(sum(1 for i in range(500)))", "500\n"),
]

failed = 0
for source, expected in ERRORS:
    shown.clear()
    with contextlib.redirect_stdout(io.StringIO()):
        shell.run_cell(source)
    text = re.sub(r"\x1b\[[\d;]*m", "", "\n".join(shown))
    missing = [part for part in expected if part not in text]
    if missing:
        failed += 1
        print(f"FAIL {source!r}\n  missing {missing}\n  got: {text}\n")
for source, expected in WORKS:
    shown.clear()
    printed = io.StringIO()
    with contextlib.redirect_stdout(printed):
        shell.run_cell(source)
    if shown or printed.getvalue() != expected:
        failed += 1
        print(f"FAIL {source!r}\n  got {printed.getvalue()!r} {shown}\n")
print(f"{len(ERRORS) + len(WORKS) - failed} passed, {failed} failed")
sys.exit(bool(failed))
