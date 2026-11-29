(function(window) {
    'use strict';

    var SignalParser = {
        parse: function(tokens) {
            var pos = 0;
            var ast = { aspects: {}, aspectList: [], mainloops: [], timers: [], variables: {}, enums: {}, groups: {} };

            function peek() { return tokens[pos] || { type: 'EOF', line: 0 }; }
            function next() { return tokens[pos++]; }
            function match(type) {
                if (peek().type === type) return next();
                if (type === 'SEMI') {
                    var pt = peek().type;
                    if (pt === 'RBRACE' || pt === 'EOF' || pt === 'ELIF' || pt === 'ELSE' || pt === 'SECTION') return null;
                }
                return null;
            }

            function parsePrimary() {
                if (peek().type === 'LPAREN') { next(); var expr = parseOr(); match('RPAREN'); return expr; }
                if (peek().type === 'NOT') { next(); return { type: 'NOT', expr: parsePrimary() }; }

                if ((peek().type === 'BLOCK' || peek().type === 'TRACK') && tokens[pos + 1] && tokens[pos + 1].type !== 'IS') {
                    next();
                    var bTarget = (next() || {}).value || 'next';
                    if (peek().type === 'IS') next();
                    var bNeg = false;
                    if (peek().type === 'NOT') { next(); bNeg = true; }
                    var bState = (next() || {}).value || 'OCCUPIED';
                    var bNode = { type: 'BLOCK_STATE', target: bTarget, state: bState };
                    return bNeg ? { type: 'NOT', expr: bNode } : bNode;
                }

                if (peek().type === 'SWITCH' && tokens[pos + 1] && tokens[pos + 1].type !== 'IS') {
                    next();
                    var swTarget = (next() || {}).value || '';
                    if (peek().type === 'IS') next();
                    var swNeg = false;
                    if (peek().type === 'NOT') { next(); swNeg = true; }
                    var swPos = (next() || {}).value || 'NORMAL';
                    var swNode = { type: 'SWITCH_STATE', target: swTarget, state: swPos };
                    return swNeg ? { type: 'NOT', expr: swNode } : swNode;
                }

                if (peek().type === 'ROUTE' && tokens[pos + 1] && tokens[pos + 1].type !== 'IS') {
                    next();
                    var rtTarget = (next() || {}).value || '';
                    if (peek().type === 'IS') next();
                    var rtNeg = false;
                    if (peek().type === 'NOT') { next(); rtNeg = true; }
                    var rtState = (next() || {}).value || 'ACTIVE';
                    var rtNode = { type: 'ROUTE_STATE', target: rtTarget, state: rtState };
                    return rtNeg ? { type: 'NOT', expr: rtNode } : rtNode;
                }

                if (peek().type === 'ASPECT') {
                    next();
                    if (peek().type === 'IS') {
                        next();
                        var isNegated = false;
                        if (peek().type === 'NOT') { next(); isNegated = true; }
                        var aspTok = next();
                        var node = { type: 'ASPECT_IS', target: (aspTok || {}).value || '' };
                        return isNegated ? { type: 'NOT', expr: node } : node;
                    }
                    return { type: 'LAMP_SET', lamp: 'ASPECT' };
                }

                var leftVal = (next() || {}).value || '';
                if (peek().type === 'GT') { next(); return { type: 'GT', left: leftVal, right: (next() || {}).value || '0' }; }
                if (peek().type === 'LT') { next(); return { type: 'LT', left: leftVal, right: (next() || {}).value || '0' }; }
                if (peek().type === 'IS') {
                    next();
                    var isNeg = false;
                    if (peek().type === 'NOT') { next(); isNeg = true; }
                    var t = next();
                    if (t && t.type === 'SET') {
                        var lNode = { type: 'LAMP_SET', lamp: leftVal };
                        return isNeg ? { type: 'NOT', expr: lNode } : lNode;
                    }
                    var node2 = { type: 'IS', left: leftVal, right: (t || {}).value || '' };
                    return isNeg ? { type: 'NOT', expr: node2 } : node2;
                }
                if (peek().type === 'SET') { next(); return { type: 'LAMP_SET', lamp: leftVal }; }
                return { type: 'LAMP_SET', lamp: leftVal };
            }

            function parseNot() { return peek().type === 'NOT' ? (next(), { type: 'NOT', expr: parseNot() }) : parsePrimary(); }
            function parseAnd() {
                var left = parseNot();
                while (peek().type === 'AND') { next(); left = { type: 'AND', left: left, right: parseNot() }; }
                return left;
            }
            function parseOr() {
                var left = parseAnd();
                while (peek().type === 'OR') { next(); left = { type: 'OR', left: left, right: parseAnd() }; }
                return left;
            }

            function parseBlockOrSingle() {
                var acts = [];
                if (peek().type === 'COMMA') {
                    next(); var sAct = parseStatement(); if (sAct) acts.push(sAct);
                } else if (peek().type === 'LBRACE') {
                    match('LBRACE');
                    while (peek().type !== 'RBRACE' && peek().type !== 'EOF') {
                        if (peek().type === 'SEMI') { next(); continue; }
                        var bAct = parseStatement(); if (bAct) acts.push(bAct);
                    }
                    match('RBRACE');
                } else {
                    var sAct2 = parseStatement(); if (sAct2) acts.push(sAct2);
                }
                return acts;
            }

            function isElif() {
                if (peek().type === 'ELIF') return true;
                if (peek().type === 'ELSE' && tokens[pos + 1] && tokens[pos + 1].type === 'IF') return true;
                return false;
            }

            function consumeElif() {
                if (peek().type === 'ELIF') return next();
                if (peek().type === 'ELSE') { var elTok = next(); next(); return elTok; }
                return null;
            }

            function skipSemiBeforeBranch() {
                if (peek().type === 'SEMI') {
                    var nextTok = tokens[pos + 1];
                    if (nextTok && (nextTok.type === 'ELIF' || nextTok.type === 'ELSE')) next();
                }
            }

            function parseStatement() {
                var tok = peek();
                if (!tok || tok.type === 'EOF' || tok.type === 'RBRACE') return null;

                if (tok.type === 'LABEL') {
                    next(); var lName = (next() || {}).value; match('SEMI');
                    return { op: 'label', name: lName, line: tok.line };
                }
                if (tok.type === 'END') { next(); match('SEMI'); return { op: 'end', line: tok.line }; }
                if (tok.type === 'IF') {
                    var ifTok = next(), expr = parseOr();
                    var actions = parseBlockOrSingle(), elifs = [];
                    var elseActions = null, elseLine = null;

                    skipSemiBeforeBranch();
                    while (isElif()) {
                        var elifTok = consumeElif();
                        var elifExpr = parseOr(), elifActions = parseBlockOrSingle();
                        elifs.push({ expr: elifExpr, actions: elifActions, line: elifTok.line });
                        skipSemiBeforeBranch();
                    }

                    if (peek().type === 'ELSE') {
                        var elseTok = next(); elseLine = elseTok.line; elseActions = parseBlockOrSingle();
                    }
                    if (peek().type === 'SEMI') match('SEMI');
                    return { op: 'if', expr: expr, actions: actions, elifs: elifs, elseActions: elseActions, line: ifTok.line, elseLine: elseLine };
                }
                if (tok.type === 'DELAY') {
                    next(); var dTok = next();
                    var dur = dTok ? (dTok.value.indexOf('s') !== -1 ? parseFloat(dTok.value) * 1000 : parseInt(dTok.value, 10)) : 1000;
                    match('SEMI');
                    return { op: 'delay', duration: dur, line: tok.line };
                }
                if (tok.type === 'RESUME') {
                    next();
                    if (peek().type === 'AFTER') {
                        next();
                        if (peek().type === 'NEXTACTION' || peek().type === 'ONNEXTACTION') {
                            next(); match('SEMI');
                            return { op: 'resume_onnextaction', line: tok.line };
                        }
                        var rTok = next();
                        var rDur = rTok ? (rTok.value.indexOf('s') !== -1 ? parseFloat(rTok.value) * 1000 : parseInt(rTok.value, 10)) : 1000;
                        match('SEMI');
                        return { op: 'resume_after', duration: rDur, line: tok.line };
                    }
                    if (peek().type === 'ONNEXTACTION' || peek().type === 'NEXTACTION') {
                        next(); match('SEMI');
                        return { op: 'resume_onnextaction', line: tok.line };
                    }
                    match('SEMI');
                    return null;
                }
                if (tok.type === 'ASPECT') {
                    next(); var asp = (next() || {}).value || ''; match('SEMI');
                    return { op: 'aspect', target: asp, line: tok.line };
                }
                if (tok.type === 'SWITCH' && tokens[pos + 1] && tokens[pos + 1].type !== 'EQUALS') {
                    next();
                    var swCmdId = (next() || {}).value || '';
                    if (peek().type === 'EQUALS') match('EQUALS');
                    var swCmdVal = (next() || {}).value || 'NORMAL';
                    match('SEMI');
                    return { op: 'switch_set', target: swCmdId, value: swCmdVal, line: tok.line };
                }
                if (tok.type === 'ROUTE' && tokens[pos + 1] && tokens[pos + 1].type !== 'EQUALS') {
                    next();
                    var rtCmdId = (next() || {}).value || '';
                    if (peek().type === 'EQUALS') match('EQUALS');
                    var rtCmdVal = (next() || {}).value || 'ACTIVE';
                    match('SEMI');
                    return { op: 'route_set', target: rtCmdId, value: rtCmdVal, line: tok.line };
                }
                if (tok.type === 'TRAIN') {
                    next();
                    var trSub = (next() || {}).value || 'stop';
                    var trUp = trSub.toUpperCase();
                    if (trUp === 'MAXSPEED' || trUp === 'SPEED') {
                        var spTok = next();
                        var spVal = parseInt((spTok || {}).value, 10);
                        if (isNaN(spVal)) spVal = 0;
                        match('SEMI');
                        return { op: 'train_speed', speed: spVal, line: tok.line };
                    }
                    match('SEMI');
                    return { op: 'train_action', action: (trUp === 'MOVE' || trUp === 'PROCEED') ? 'MOVE' : 'STOP', line: tok.line };
                }
                if (tok.type === 'OVERRIDE') {
                    next();
                    var ovLeft = (next() || {}).value || '';
                    var ovSig = ovLeft.indexOf('.') !== -1 ? ovLeft.split('.')[0] : ovLeft;
                    if (peek().type === 'ASPECT') next();
                    var ovAsp = (next() || {}).value || '';
                    match('SEMI');
                    return { op: 'net_aspect', signal: ovSig, target: ovAsp, line: tok.line };
                }
                if (tok.type === 'SET') {
                    next(); var sLamp = next();
                    if (sLamp && sLamp.type === 'ROUTE') {
                        var srId = (next() || {}).value || '';
                        if (peek().type === 'SEMI') match('SEMI');
                        return { op: 'route_set', target: srId, value: 'ACTIVE', line: tok.line };
                    }
                    if (sLamp && sLamp.type === 'MATRIX') {
                        if (peek().type !== 'SEMI' && peek().type !== 'EOF' && peek().type !== 'RBRACE') {
                            if (peek().type === 'EQUALS') match('EQUALS');
                            var mText = (next() || {}).value || '';
                            if (peek().type === 'SEMI') match('SEMI');
                            return { op: 'matrix_set', text: mText, line: tok.line };
                        }
                        if (peek().type === 'SEMI') match('SEMI');
                        return { op: 'matrix_set', line: tok.line };
                    }
                    if (sLamp && sLamp.value && sLamp.value.indexOf('.') !== -1) {
                        var sParts = sLamp.value.split('.');
                        if (peek().type === 'SEMI') match('SEMI');
                        return { op: 'net_set', signal: sParts[0], target: sParts[1], line: tok.line };
                    }
                    if (peek().type === 'SEMI') match('SEMI');
                    return { op: 'set', target: (sLamp || {}).value || '', line: tok.line };
                }
                if (tok.type === 'UNSET') {
                    next(); var uLamp = next();
                    if (uLamp && uLamp.type === 'ROUTE') {
                        var urId = (next() || {}).value || '';
                        if (peek().type === 'SEMI') match('SEMI');
                        return { op: 'route_set', target: urId, value: 'CLEAR', line: tok.line };
                    }
                    if (uLamp && uLamp.type === 'MATRIX') {
                        if (peek().type === 'SEMI') match('SEMI');
                        return { op: 'matrix_unset', line: tok.line };
                    }
                    if (uLamp && uLamp.value && uLamp.value.indexOf('.') !== -1) {
                        var uParts = uLamp.value.split('.');
                        if (peek().type === 'SEMI') match('SEMI');
                        return { op: 'net_unset', signal: uParts[0], target: uParts[1], line: tok.line };
                    }
                    if (peek().type === 'SEMI') match('SEMI');
                    return { op: 'unset', target: (uLamp || {}).value || '', line: tok.line };
                }
                if (tok.type === 'MATRIX') {
                    next();
                    if (peek().type === 'EQUALS') match('EQUALS');
                    var matText = (next() || {}).value || '';
                    if (peek().type === 'SEMI') match('SEMI');
                    return { op: 'matrix_assign', text: matText, line: tok.line };
                }
                if (tok.type === 'BLINK') {
                    next(); var bLamp = next(), bRate = next(); match('SEMI');
                    return { op: 'blink', target: (bLamp || {}).value || '', rate: parseInt((bRate || {}).value, 10) || 500, line: tok.line };
                }
                if (tok.type === 'JUMP' || tok.type === 'GOTO') {
                    next(); var jTarget = (next() || {}).value || ''; match('SEMI');
                    return { op: 'jump', target: jTarget, line: tok.line };
                }
                if (tok.type === 'IDENT' && tok.value.indexOf('.') !== -1) {
                    var dotParts = tok.value.split('.');
                    if (dotParts[1] && dotParts[1].toUpperCase() === 'ASPECT' && tokens[pos + 1] && tokens[pos + 1].type !== 'EQUALS') {
                        next();
                        var dotAsp = (next() || {}).value || '';
                        match('SEMI');
                        return { op: 'net_aspect', signal: dotParts[0], target: dotAsp, line: tok.line };
                    }
                }
                if (tok.type === 'IDENT' && tokens[pos + 1] && tokens[pos + 1].type === 'EQUALS') {
                    var varId = next().value; next();
                    var varVal = (next() || {}).value || '0'; match('SEMI');
                    return { op: 'assign', target: varId, value: varVal, line: tok.line };
                }
                next(); match('SEMI');
                return null;
            }

            while (pos < tokens.length && peek().type !== 'EOF') {
                var tok = peek();
                if (tok.type === 'SEMI') {
                    next();
                } else if (tok.type === 'SECTION') {
                    next();
                    if (peek().type === 'STRING' || peek().type === 'IDENT') next();
                    if (peek().type === 'SEMI') match('SEMI');
                } else if (tok.type === 'INT') {
                    next(); var iName = next(); match('EQUALS'); ast.variables[iName.value] = parseInt((next() || {}).value, 10) || 0; match('SEMI');
                } else if (tok.type === 'ENUM') {
                    next(); var eName = next(); var members = []; match('LBRACE');
                    while (peek().type !== 'RBRACE' && peek().type !== 'EOF') {
                        var mem = next(); if (mem.type === 'IDENT') members.push(mem.value); match('COMMA');
                    }
                    match('RBRACE'); match('SEMI'); ast.enums[eName.value] = members;
                } else if (tok.type === 'GROUP') {
                    next(); var gName = next(); var gItems = []; match('LBRACE');
                    while (peek().type !== 'RBRACE' && peek().type !== 'EOF') {
                        var it = next(); if (it.type === 'IDENT') gItems.push(it.value); match('COMMA');
                    }
                    match('RBRACE'); match('SEMI'); ast.groups[gName.value] = gItems;
                } else if (ast.enums[tok.value]) {
                    next(); var vName = next(); match('EQUALS'); ast.variables[vName.value] = (next() || {}).value; match('SEMI');
                } else if (tok.type === 'ASPECT') {
                    next(); var aspName = (next() || {}).value || 'UNNAMED';
                    var aspectDef = { name: aspName, line: tok.line, sets: [], unsets: [], matrixLit: undefined, matrixText: undefined, trainAction: undefined, trainMaxSpeed: undefined };
                    match('LBRACE');
                    while (peek().type !== 'RBRACE' && peek().type !== 'EOF') {
                        var bTok = next();
                        if (bTok.type === 'TRAIN') {
                            var aTr = (next() || {}).value || 'stop';
                            var aTrUp = aTr.toUpperCase();
                            if (aTrUp === 'MAXSPEED' || aTrUp === 'SPEED') {
                                var aSp = parseInt((next() || {}).value, 10);
                                aspectDef.trainMaxSpeed = isNaN(aSp) ? 0 : aSp;
                            } else {
                                aspectDef.trainAction = (aTrUp === 'MOVE' || aTrUp === 'PROCEED') ? 'MOVE' : 'STOP';
                                if (aspectDef.trainAction === 'STOP' && aspectDef.trainMaxSpeed === undefined) aspectDef.trainMaxSpeed = 0;
                            }
                        } else if (bTok.type === 'SET') {
                            var lTok = next();
                            if (lTok && lTok.type === 'MATRIX') {
                                if (peek().type !== 'SEMI' && peek().type !== 'EOF' && peek().type !== 'RBRACE') {
                                    if (peek().type === 'EQUALS') match('EQUALS');
                                    aspectDef.matrixText = (next() || {}).value || '';
                                    aspectDef.matrixLit = true;
                                } else { aspectDef.matrixLit = true; }
                            } else if (lTok) aspectDef.sets.push(lTok.value);
                        } else if (bTok.type === 'UNSET') {
                            var uTok = next();
                            if (uTok && uTok.type === 'MATRIX') aspectDef.matrixLit = false;
                            else if (uTok) aspectDef.unsets.push(uTok.value);
                        } else if (bTok.type === 'MATRIX') {
                            if (peek().type === 'EQUALS') match('EQUALS');
                            aspectDef.matrixText = (next() || {}).value || '';
                        }
                        if (peek().type === 'SEMI') match('SEMI');
                    }
                    match('RBRACE'); ast.aspects[aspName] = aspectDef; ast.aspectList.push(aspName);
                } else if (tok.type === 'MAINLOOP' || tok.type === 'LOOP') {
                    next(); var loopBlock = { line: tok.line, statements: [] }; match('LBRACE');
                    while (peek().type !== 'RBRACE' && peek().type !== 'EOF') {
                        if (peek().type === 'SEMI') { next(); continue; }
                        var stmt = parseStatement(); if (stmt) loopBlock.statements.push(stmt);
                    }
                    match('RBRACE'); ast.mainloops.push(loopBlock);
                } else if (tok.type === 'TIMER') {
                    next(); var tDur = next(); var dur = tDur ? (tDur.value.indexOf('s') !== -1 ? parseFloat(tDur.value) * 1000 : parseInt(tDur.value, 10)) : 5000;
                    var timerDef = { duration: dur, action: 'next', line: tok.line }; match('LBRACE');
                    while (peek().type !== 'RBRACE' && peek().type !== 'EOF') {
                        var tAct = next();
                        if (tAct.type === 'NEXT' || tAct.type === 'PREV') timerDef.action = tAct.type.toLowerCase();
                        else if (tAct.type === 'JUMP') timerDef.action = (next() || {}).value || 'next';
                        match('SEMI');
                    }
                    match('RBRACE'); ast.timers.push(timerDef);
                } else next();
            }
            return ast;
        }
    };

    window.SignalParser = SignalParser;
})(window);