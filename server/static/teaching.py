"""Loaded into every notebook when Python starts.

1. Stops a `while` loop after LOOP_LIMIT runs. To allow more in one cell, put
   this comment anywhere in it:   # loop limit: 100
2. Replaces Python's error report with a plain-English one.

EDIT THE WORDING in MESSAGES. Each entry is:
    (error type, pattern in Python's message, what happened, clue)
The first match is used. {0}, {1}... are the bracketed parts of the pattern.
Use "" as the pattern to match any message of that type.
"""


def _nb_setup():
    import ast
    import builtins
    import difflib
    import keyword
    import linecache
    import re
    import warnings

    if hasattr(builtins, "_nb_new_counter"):
        return  # already set up

    LOOP_LIMIT = 20

    MESSAGES = [
        # ---- Loops ----
        ("LoopLimitError", r"(\d+)",
         "This while loop ran {0} times, so it was stopped.",
         "Look at the condition after while. Does anything inside the loop change it, so that it can become False?"),

        # ---- Indentation ----
        ("IndentationError", r"expected an indented block after '?(\w+)",
         "Python expected an indented line after your {0} line.",
         "Code that belongs inside {0} needs to be indented. Press Tab at the start of the line."),
        ("IndentationError", r"expected an indented block",
         "Python expected this line to be indented.",
         "Lines that belong inside the line above need to be indented. Press Tab at the start."),
        ("IndentationError", r"unexpected indent",
         "This line is indented, but it shouldn't be.",
         "Compare the start of this line with the line above. Is there extra space?"),
        ("IndentationError", r"unindent does not match",
         "This line's indentation doesn't line up with the lines above.",
         "Lines in the same block must start in exactly the same place. Use Tab instead of counting spaces."),
        ("TabError", "",
         "This code mixes tabs and spaces.",
         "Delete the space at the start of each indented line and press Tab instead."),

        # ---- Syntax ----
        ("SyntaxError", r"expected ':'",
         "There is a colon missing.",
         "Lines starting with if, elif, else, for, while and def must end with a colon :"),
        ("SyntaxError", r"'(.)' was never closed",
         "You opened a bracket {0} but never closed it.",
         "Count the opening and closing brackets on this line. Each one needs a partner."),
        ("SyntaxError", r"unmatched '(.)'",
         "There is a closing bracket {0} with no opening bracket.",
         "Count the brackets on this line. Is there one too many, or is an opening one missing?"),
        ("SyntaxError", r"does not match opening parenthesis",
         "The brackets on this line don't match.",
         "A ( must be closed with ) and a [ must be closed with ]."),
        ("SyntaxError", r"unterminated (f-)?string literal",
         "Some text is missing a speech mark.",
         "Text needs a matching speech mark at the start and at the end."),
        ("SyntaxError", r"Missing parentheses in call to '(\w+)",
         "{0} needs brackets.",
         "Put brackets around what you want to {0}."),
        ("SyntaxError", r"cannot assign to",
         "The left side of = must be a variable name.",
         "Write the variable name first, then =, then the value. Are they the wrong way round?"),
        ("SyntaxError", r"Maybe you meant '=='",
         "You used = where Python expected a comparison.",
         "One = stores a value. Which symbol checks whether two things are equal?"),
        ("SyntaxError", r"[Dd]id you mean '(\w+)'",
         "Python doesn't recognise one of the words on this line.",
         "Check your spelling. Did you mean {0}?"),
        ("SyntaxError", r"Perhaps you forgot a comma",
         "Two things are next to each other with nothing between them.",
         "Is there a comma, an operator such as +, or a speech mark missing?"),
        ("SyntaxError", r"invalid decimal literal",
         "A name or number on this line isn't written correctly.",
         "Variable names can't start with a number."),
        ("SyntaxError", r"invalid character '(.)'",
         "Python doesn't understand the character {0}",
         "This often happens when code is copied from a document. Delete it and type it again."),
        ("SyntaxError", r"'(break|continue|return)'",
         "{0} is in the wrong place.",
         "break and continue must be inside a loop. return must be inside a function. Check your indentation."),
        ("SyntaxError", "",
         "Python couldn't understand this line.",
         "Check the spelling, brackets, speech marks and colons. If the line looks right, check the one above it."),

        # ---- Names ----
        ("UnboundLocalError", r"variable '(\w+)'",
         "The function uses {0} before giving it a value.",
         "Variables made outside a function can't be changed inside it. Could you pass {0} in as a parameter?"),
        ("NameError", r"name '(\w+)'",
         "Python doesn't know what {0} is.",
         "If {0} is a variable, has the line that creates it been run? If it is text, it needs speech marks."),

        # ---- Types ----
        ("TypeError", r"can only concatenate str \(not \"(\w+)\"\) to str",
         "You tried to join text to something that isn't text.",
         "+ only joins text to text. Use str() to turn the other value into text, or use a comma in print()."),
        ("TypeError", r"unsupported operand type\(s\) for (\S+) .*'str'",
         "You tried to do a calculation with text.",
         "input() always gives you text. What could you put around it to turn it into a number?"),
        ("TypeError", r"unsupported operand type\(s\) for (\S+) .*'NoneType'",
         "One of the values in this calculation is empty (None).",
         "Did you store the result of print(), or forget to return a value from a function?"),
        ("TypeError", r"unsupported operand type\(s\) for (\S+) '(\w+)' and '(\w+)'",
         "Python can't use {0} with these two types of value.",
         "Use print(type(...)) to check what type each value is."),
        ("TypeError", r"'(\S+)' not supported between instances of .*'str'",
         "You tried to compare text with a number.",
         "input() always gives you text. What could you put around it to turn it into a number?"),
        ("TypeError", r"not all arguments converted",
         "You tried to do a calculation with text.",
         "input() always gives you text. What could you put around it to turn it into a number?"),
        ("TypeError", r"'(str|int|float|list|bool|dict)' object is not callable",
         "You put brackets after something that isn't a function.",
         "Is there a missing * or comma before the bracket? Or have you used a function's name, such as input or print, as a variable name?"),
        ("TypeError", r"'int' object is not iterable",
         "A for loop can't count through a single number.",
         "To repeat something a number of times, use range()."),
        ("TypeError", r"'(\w+)' object is not subscriptable",
         "You used square brackets on something that isn't a list or text.",
         "Is this variable what you think it is? Print it to check."),
        ("TypeError", r"indices must be integers",
         "The position in square brackets must be a whole number.",
         "Positions are numbers such as 0, 1 and 2. If it came from input(), turn it into a number first."),
        ("TypeError", r"(\w+)\(\) missing (\d+) required positional argument",
         "{0}() needs more values in its brackets. Missing: {1}",
         "Look at the def line for {0}. How many parameters does it have?"),
        ("TypeError", r"(\w+)\(\) takes (.+) but (\d+) (?:was|were) given",
         "You gave {0}() the wrong number of values.",
         "Look at the def line for {0}. How many parameters does it have?"),

        # ---- Values ----
        ("ValueError", r"invalid literal for int\(\) with base 10: (.*)",
         "int() couldn't turn {0} into a whole number.",
         "int() only works on whole numbers such as 7. For decimals, use float()."),
        ("ValueError", r"could not convert string to float: (.*)",
         "float() couldn't turn {0} into a number.",
         "float() only works on text that looks like a number, such as 2.5."),
        ("ValueError", r"not in list",
         "That value isn't in the list.",
         "Check the spelling and capital letters, or check it is there first using in."),
        ("ZeroDivisionError", "",
         "You tried to divide by zero, which is impossible.",
         "Which variable is on the right of the / ? Print it to see why it is 0."),
        ("IndexError", r"string index",
         "There is no character at that position in the text.",
         "Positions start at 0, so the last one is the length minus 1."),
        ("IndexError", "",
         "There is no item at that position in the list.",
         "Positions start at 0, so the last one is the length minus 1."),
        ("KeyError", r"(.*)",
         "The dictionary doesn't have the key {0}.",
         "Check the spelling and capital letters. Print the dictionary to see its keys."),

        # ---- Everything else ----
        ("AttributeError", r"'(\w+)' object has no attribute '(\w+)'",
         "A value of type {0} doesn't have anything called {1}.",
         "Check the spelling after the dot, and check the variable holds what you expect."),
        ("AttributeError", r"module '(\w+)' has no attribute '(\w+)'",
         "The {0} module doesn't have anything called {1}.",
         "Check the spelling and capital letters after the dot."),
        ("ModuleNotFoundError", r"No module named '(.+)'",
         "Python couldn't find a module called {0}.",
         "Check the spelling. Some modules, such as tkinter and turtle, don't work in this notebook."),
        ("RecursionError", "",
         "A function kept calling itself and never stopped.",
         "What should make it stop? Check that it can reach that point."),
        ("FileNotFoundError", "",
         "Python couldn't find that file.",
         "Check the spelling of the file name, including the ending such as .txt."),
    ]

    class LoopLimitError(Exception):
        pass

    LoopLimitError.__module__ = "builtins"  # so it isn't shown as __main__.LoopLimitError

    shell = get_ipython()  # noqa: F821 - provided by IPython
    state = {"limit": LOOP_LIMIT, "source": ""}
    warnings.filterwarnings("ignore", category=SyntaxWarning)  # the error itself is explained

    # ------------------------------------------------------------ loop limit
    def read_limit(lines):
        state["source"] = "".join(lines)
        found = re.search(r"#\s*loop limit:\s*(\d+)", state["source"], re.I)
        state["limit"] = int(found.group(1)) if found else LOOP_LIMIT
        return lines

    def new_counter(limit):
        runs = 0

        def count():
            nonlocal runs
            runs += 1
            if runs > limit:
                raise LoopLimitError(f"while loop stopped after {limit} runs")
        return count

    class LimitWhile(ast.NodeTransformer):
        def visit_While(self, node):
            self.generic_visit(node)
            name = f"_nb_loop_{node.lineno}_{node.col_offset}"
            start = ast.parse(f"{name} = _nb_new_counter({state['limit']})").body[0]
            check = ast.parse(f"{name}()").body[0]
            for new in (start, check):
                for part in ast.walk(new):
                    ast.copy_location(part, node)
                    if hasattr(part, "end_lineno"):
                        part.end_lineno = node.test.end_lineno
                        part.end_col_offset = node.test.end_col_offset
            node.body.insert(0, check)
            return [start, node]

    builtins._nb_new_counter = new_counter
    shell.input_transformers_cleanup.append(read_limit)
    shell.ast_transformers.append(LimitWhile())

    # ---------------------------------------------------------------- errors
    this_file = new_counter.__code__.co_filename

    def real_syntax_error(error):
        """IPython only says "incomplete input". Ask Python for the proper reason."""
        if "incomplete input" in str(error):
            try:
                compile(state["source"], "<cell>", "exec")
            except SyntaxError as better:
                return better
        return error

    def find_place(error):
        """Line number, its code, and the function it is in (or None)."""
        if isinstance(error, SyntaxError):
            return error.lineno, (error.text or "").strip(), None
        place = (None, "", None)
        trace = error.__traceback__
        while trace:
            frame = trace.tb_frame
            code = frame.f_code
            if frame.f_globals is shell.user_ns and code.co_filename != this_file:
                line = linecache.getline(code.co_filename, trace.tb_lineno).strip()
                inside = None if code.co_name.startswith("<") else code.co_name
                place = (trace.tb_lineno, line, inside)
            trace = trace.tb_next
        return place

    def similar(word, choices):
        by_lower = {choice.lower(): choice for choice in choices}
        match = difflib.get_close_matches(word.lower(), by_lower, n=1, cutoff=0.75)
        return by_lower[match[0]] if match else None

    def special_clue(kind, error, line):
        """Clues that depend on the pupil's own code."""
        if kind == "NameError" and getattr(error, "name", None):
            mine = [n for n in shell.user_ns if not n.startswith("_")]
            known = mine + [n for n in dir(builtins) if n.islower() and not n.startswith("_")]
            match = similar(error.name, [n for n in known if n != error.name])
            if match:
                return f"Check your spelling and capital letters. Did you mean {match}?"
        if "____" in line:
            return "Replace every ____ on this line with your own code."
        if kind == "SyntaxError":
            if re.match(r"else\s+if\b", line):
                return "Python has a single word for else if. What is it?"
            if re.match(r"else\b.*[<>=]", line):
                return "else never has a condition. If you need one, use elif."
            word = re.match(r"[A-Za-z]+", line)
            if word and word.group() not in keyword.kwlist:
                starters = ["if", "elif", "else", "for", "while", "def", "import", "from", "return"]
                match = similar(word.group(), starters)
                if match:
                    return f"Check the first word. Did you mean {match}?"
        return None

    def explain(error):
        error = real_syntax_error(error)
        kind = type(error).__name__
        message = str(error.msg if isinstance(error, SyntaxError) else error)
        line_no, line, function = find_place(error)
        what = "Something went wrong when this line ran."
        clue = "Read Python's message below, then check this line carefully."
        for name, pattern, this_what, this_clue in MESSAGES:
            if name == kind:
                found = re.search(pattern, message)
                if found:
                    parts = [part or "" for part in found.groups()]
                    what, clue = this_what.format(*parts), this_clue.format(*parts)
                    break
        clue = special_clue(kind, error, line) or clue

        bold, red, blue, grey, off = "\x1b[1m", "\x1b[1;31m", "\x1b[1;34m", "\x1b[90m", "\x1b[0m"
        where = f"Error on line {line_no}" if line_no else "Error"
        if function:
            where += f", inside the function {function}()"
        out = [f"{red}{where}{off}"]
        if line:
            out += [f"    {line}"]
        out += ["", f"{bold}{what}{off}", f"{blue}Clue:{off} {clue}", "",
                f"{grey}Python's message: {kind}: {message}{off}"]
        return "\n".join(out).split("\n")

    original = shell._showtraceback

    def friendly(etype, evalue, stb):
        try:
            stb = explain(evalue)
        except Exception:
            pass  # if this ever fails, show Python's normal report
        return original(etype, evalue, stb)

    shell._showtraceback = friendly


_nb_setup()
del _nb_setup
