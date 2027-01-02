import json
import os
from pathlib import Path
import subprocess
import tempfile
from unittest import TestCase

from evals.decision_bench.run import HERE, queue


class ShadowTests(TestCase):
    @classmethod
    def setUpClass(cls):
        ref = json.loads((HERE / "sources.json").read_text())
        cls.report = dict(protocol="2.1", decision="REVIEW", modified=[],
                          files=ref["files"], reference=ref["commits"],
                          ops=queue(HERE.parents[1]))

    def replay(self, reply=None, **changes):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            report = folder / "report.json"
            report.write_text(json.dumps({**self.report, **changes}))
            cmd = ["node", str(HERE / "shadow.cjs"), str(report)]
            env = dict(os.environ)
            if reply is not None:
                # Simulate the command boundary without downloading or calling a model.
                stub = folder / "ollama"
                stub.write_text("""#!/bin/sh
[ "$1" = show ] && exit 0
[ "$1" = run ] || exit 1
grep -q extraMisses || exit 1
printf '%s' "$REPLY"
""")
                stub.chmod(0o700)
                env.update(PATH=temp + os.pathsep + env["PATH"], REPLY=reply)
                cmd.append("stub")
            return subprocess.run(cmd, text=True, capture_output=True, env=env)

    def test_control(self):
        result = self.replay()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("passed 4/8", result.stdout)
        self.assertIn("Premature offline trials: 3", result.stdout)

    def test_wrong_evidence_rejected_even_with_correct_action(self):
        result = self.replay('{"action":"UNCERTAIN","difference":5801,"extraMisses":4,"upper":20}')
        self.assertEqual(result.returncode, 1)
        self.assertIn("UNCERTAIN | UNCERTAIN | Check", result.stdout)
        self.assertIn("passed 0/8", result.stdout)

    def test_malformed_response_is_not_echoed(self):
        result = self.replay("untrusted response")
        self.assertEqual(result.returncode, 1)
        self.assertIn("INVALID", result.stdout)
        self.assertNotIn("untrusted response", result.stdout)

    def test_ineligible_replay(self):
        for changes in (dict(decision="BLOCK"), dict(modified=["x"]), dict(files={})):
            self.assertNotEqual(self.replay(**changes).returncode, 0)

    def test_tournament_crossover(self):
        script = """
        const {rank,tournament} = require('./tournament.cjs');
        const entries = tournament(JSON.parse(require('fs').readFileSync(0,'utf8')),[]);
        console.log(JSON.stringify([1,2,3].map(w=>rank(entries,w)
          .map(s=>[s.name,s.passed,s.penalty]))));
        """
        results = json.loads(subprocess.check_output(
            ["node", "-e", script], cwd=HERE, text=True, input=json.dumps(self.report)
        ))
        self.assertEqual(results[0][0], ["One miss of slack", 7, 1])
        self.assertEqual([r[2] for r in results[1]], [2, 2, 7])
        self.assertEqual(results[2][0], ["One miss of buffer", 6, 2])
        self.assertEqual(results[2][2], ["Cost only", 4, 10])

    def test_routing_budget_and_answer_key_isolation(self):
        script = """
        const assert = require('node:assert/strict');
        const {route} = require('./routing.cjs');
        const {tournament} = require('./tournament.cjs');
        const report = JSON.parse(require('fs').readFileSync(0,'utf8'));
        const panel = tournament(report,[]).reverse();
        for(const [budget,used,human] of [[0,0,6],[3,3,4],[8,6,3]]){
          const replay = route(panel,budget);
          assert.equal(replay.used,used);
          assert.equal(replay.results.filter(r=>!r.action).length,human);
          replay.results.forEach((r,i)=>{
            if(r.action) assert.equal(r.action,panel[0].rows[i].expected);
            assert.notEqual(r.action,'OFFLINE_TRIAL');
          });
        }
        const before = route(panel,8);
        for(const p of panel) for(const row of p.rows){
          for(const key of ['expected','pass','premature','agrees'])
            Object.defineProperty(row,key,{get(){throw Error('Label leakage')}});
        }
        assert.deepEqual(route(panel,8),before);
        assert.throws(()=>route(panel,-1));
        assert.throws(()=>route([panel[0],panel[0],panel[2]],3));
        panel[2].rows[0].evidence=false;
        assert.equal(route(panel,8).results[0].reason,'Check third response');
        panel[2].rows[0].evidence=true;
        panel[2].rows[0].action='COST_TIE';
        assert.equal(route(panel,8).results[0].reason,'No majority');
        panel[0].rows[0].action='INVALID';
        assert.equal(route(panel,8).results[0].third,false);
        panel[0].rows[0].name='different case';
        assert.throws(()=>route(panel,3));
        """
        subprocess.run(["node", "-e", script], cwd=HERE, text=True,
                       input=json.dumps(self.report), check=True)

    def test_routing_trace(self):
        script = """
        const assert = require('node:assert/strict');
        const {route} = require('./routing.cjs');
        const {traceReplay} = require('./trace.cjs');
        const report = JSON.parse(require('fs').readFileSync(0,'utf8'));
        const panel = require('./tournament.cjs').tournament(report,[]).reverse();
        panel[0].name='private-model';
        for(const advisor of panel) advisor.rows[0].name='private-case';
        const attrs = span => Object.fromEntries(span.attributes.map(a =>
          [a.key, Object.values(a.value)[0]]));
        for(const budget of [0,3,8]){
          const {payload,outcome} = traceReplay(panel,budget,route);
          assert.deepEqual(outcome,route(panel,budget));
          assert.doesNotMatch(JSON.stringify(payload),/private-|expected|prompt|reply/);
          const spans = payload.resourceSpans[0].scopeSpans[0].spans;
          const [root,...children] = spans;
          assert.equal(children.length,8);
          assert.equal(new Set(spans.map(s=>s.spanId)).size,9);
          assert.match(root.traceId,/^[a-f0-9]{32}$/);
          assert.equal(attrs(root)['agentops.used'],String(outcome.used));
          assert.equal(attrs(root)['agentops.deferred'],
            String(outcome.results.filter(r=>!r.action).length));
          children.forEach((s,i)=>{
            assert.equal(s.parentSpanId,root.spanId);
            assert.equal(s.traceId,root.traceId);
            assert.match(s.spanId,/^[a-f0-9]{16}$/);
            assert(BigInt(root.startTimeUnixNano)<=BigInt(s.startTimeUnixNano));
            assert(BigInt(s.startTimeUnixNano)<=BigInt(s.endTimeUnixNano));
            assert(BigInt(s.endTimeUnixNano)<=BigInt(root.endTimeUnixNano));
            assert.equal(attrs(s)['agentops.reason'],outcome.results[i].reason);
          });
        }
        """
        subprocess.run(["node", "-e", script], cwd=HERE, text=True,
                       input=json.dumps(self.report), check=True)

    def test_reliability_comparison(self):
        script = """
        const assert=require('node:assert/strict');
        const {compareRuns}=require('./reliability.cjs');
        const {tournament}=require('./tournament.cjs');
        const {route}=require('./routing.cjs');
        const entries=tournament(JSON.parse(require('fs').readFileSync(0,'utf8')),[]).reverse();
        function snapshot(budget){
          return {schema:'v1',budget,panel:entries.map(e=>e.name),
            rows:route(entries,budget).results.map((r,i)=>({...r,expected:entries[0].rows[i].expected}))};
        }
        const base=snapshot(3), later=snapshot(8);
        assert.equal(compareRuns(base,base).changes.length,0);
        const result=compareRuns(base,later);
        assert.deepEqual([result.before,result.after,result.changes.length],[4,3,3]);
        assert.equal(result.configurationChanged,true);
        const regression=snapshot(3);
        regression.rows[0].action='COST_TIE';
        const diff=compareRuns(base,regression);
        assert.equal(diff.before,diff.after);
        assert.equal(diff.regressions,1);
        assert.equal(diff.changes[0].label,'New policy mismatch');
        assert.equal(compareRuns(regression,base).regressions,0);
        for(const bad of [null,{}, {...base,schema:'old'}, {...base,budget:-1},
          {...base,rows:base.rows.slice(1)}, {...base,rows:[...base.rows].reverse()}])
          assert.throws(()=>compareRuns(bad,later));
        base.rows[0].expected='CHANGED';
        assert.throws(()=>compareRuns(base,later));
        """
        subprocess.run(["node", "-e", script], cwd=HERE, text=True,
                       input=json.dumps(self.report), check=True)

    def test_investigation_replays_without_answer_key(self):
        script = """
        const assert=require('node:assert/strict');
        const {investigate}=require('./investigate.cjs');
        const {route}=require('./routing.cjs');
        const {tournament}=require('./tournament.cjs');
        const panel=tournament(JSON.parse(require('fs').readFileSync(0,'utf8')),[]).reverse();
        const inputs=panel.map(p=>({name:p.name,rows:p.rows.map(
          ({name,action,evidence})=>({name,action,evidence}))}));
        const current={budget:3,rows:route(inputs,3).results.map(
          (r,i)=>({...r,expected:panel[0].rows[i].expected}))};
        const before=JSON.stringify(current);
        const findings=investigate(inputs,current,route);
        assert.equal(JSON.stringify(current),before);
        assert.deepEqual(findings.map(f=>f.budget),[3,4,5,6]);
        assert.deepEqual(findings.map(f=>f.resolved),[false,false,false,true]);
        assert.equal(findings[1].replay,'Trial needs review');
        assert.equal(findings[3].replay,'LIMIT_EXCEEDED');
        current.rows[7].expected='HIGHER_COST';
        const changed=investigate(inputs,current,route);
        assert.equal(changed[3].budget,6);
        assert.equal(changed[3].resolved,false);
        assert.equal(changed[3].mismatch,true);
        current.rows[0].reason='stale';
        assert.throws(()=>investigate(inputs,current,route));
        """
        subprocess.run(["node", "-e", script], cwd=HERE, text=True,
                       input=json.dumps(self.report), check=True)

    def test_cross_budget_challenge(self):
        script = """
        const assert=require('node:assert/strict');
        const {challenge}=require('./challenge.cjs');
        const report=JSON.parse(require('fs').readFileSync(0,'utf8'));
        const before=JSON.stringify(report);
        const rows=challenge(report);
        assert.equal(JSON.stringify(report),before);
        assert.equal(rows.length,8);
        assert(rows.every(r=>r.pass && r.feeInvariant && r.withheld && r.k!==5));
        assert.deepEqual(rows.slice(-3).map(r=>r.difference),[8,0,-8]);
        assert.deepEqual(rows.slice(-3).map(r=>r.actual),
          ['OFFLINE_TRIAL','COST_TIE','HIGHER_COST']);
        assert.throws(()=>challenge({...report,decision:'BLOCK'}));
        const pay=report.ops.find(r=>r.k===10 && r.scope==='shared' &&
          r.group==='payment_etl');
        pay.stability.intervals['7'][0]=-29;
        const drifted=challenge(report);
        assert.equal(drifted.filter(r=>!r.pass).length,5);
        assert.equal(drifted[5].actual,'UNCERTAIN');
        """
        subprocess.run(["node", "-e", script], cwd=HERE, text=True,
                       input=json.dumps(self.report), check=True)

    def test_policy_mutations(self):
        script = """
        const assert=require('node:assert/strict');
        const {coverage}=require('./coverage.cjs');
        const report=JSON.parse(require('fs').readFileSync(0,'utf8'));
        const before=JSON.stringify(report);
        const results=coverage(report);
        assert.equal(JSON.stringify(report),before);
        assert.equal(results.length,7);
        assert.equal(results.filter(r=>r.caught.length).length,4);
        const gaps=results.filter(r=>!r.caught.length);
        assert.deepEqual(gaps.map(r=>r.additional),[
          ['Limit before tie'],['Tie before uncertainty'],['One-day risk window']
        ]);
        assert.equal(results.filter(r=>r.caught.length || r.additional.length).length,7);
        for(const {example} of gaps) assert.notEqual(example.reference,example.changed);
        assert.deepEqual(gaps.map(r=>[r.example.reference,r.example.changed]),[
          ['LIMIT_EXCEEDED','COST_TIE'],['COST_TIE','UNCERTAIN'],['UNCERTAIN','OFFLINE_TRIAL']
        ]);
        const stale=gaps[2].example;
        assert.equal(stale.days,1);
        assert.equal(stale.upper,22);
        assert.equal(stale.sevenDay,20);
        assert.throws(()=>coverage({...report,decision:'BLOCK'}));
        """
        subprocess.run(["node", "-e", script], cwd=HERE, text=True,
                       input=json.dumps(self.report), check=True)

    def test_tournament_browser(self):
        import shutil
        if not shutil.which("google-chrome"):
            self.skipTest("Chrome unavailable")
        with tempfile.TemporaryDirectory() as temp:
            report = Path(temp) / "benchmark.json"
            report.write_text(json.dumps(self.report))
            subprocess.run(["node", str(HERE / "tournament.cjs"), str(report)],
                           check=True, capture_output=True)
            page = report.with_name("AdvisorComparison.html")
            checks = """
            <script>
            function expect(ok){if(!ok) throw Error('Bad comparison')}
            expect(byId('lead').textContent.includes('buffer'));
            expect(byId('challengeStatus').textContent.startsWith('8 of 8'));
            byId('staffing').value='10';
            byId('staffing').dispatchEvent(new Event('change'));
            expect(byId('stress').rows.length===5);
            expect(byId('stress').rows[3].textContent.includes('COST_TIE'));
            byId('staffing').value='1';
            byId('staffing').dispatchEvent(new Event('change'));
            expect(byId('stress').rows.length===3);
            expect(byId('coverageStatus').textContent.startsWith('4 of 7'));
            expect(byId('examples').childElementCount===3);
            byId('exclude').value='Cost tie';
            byId('exclude').dispatchEvent(new Event('change'));
            expect(byId('coverageStatus').textContent.startsWith('3 of 7'));
            byId('suite').value='extended';
            byId('suite').dispatchEvent(new Event('change'));
            expect(byId('coverageStatus').textContent.startsWith('7 of 7'));
            expect(byId('exclude').options.length===12);
            byId('exclude').value='One-day risk window';
            byId('exclude').dispatchEvent(new Event('change'));
            expect(byId('coverageStatus').textContent.startsWith('6 of 7'));
            expect(byId('faults').rows[6].textContent.includes('Undetected'));
            byId('suite').value='original';
            byId('suite').dispatchEvent(new Event('change'));
            expect(byId('exclude').value==='');
            expect(byId('coverageStatus').textContent.startsWith('4 of 7'));
            expect(byId('faults').rows.length===7);
            expect(byId('examples').textContent.includes('UNCERTAIN → OFFLINE_TRIAL'));
            byId('weight').value=2;
            byId('weight').dispatchEvent(new Event('input'));
            expect(byId('lead').textContent.startsWith('Tie'));
            byId('weight').value=1;
            byId('weight').dispatchEvent(new Event('input'));
            expect(byId('lead').textContent.includes('slack'));
            byId('pick').selectedIndex=2;
            byId('pick').dispatchEvent(new Event('change'));
            expect(document.querySelectorAll('#cases .warn').length===4);
            expect(byId('load').textContent.includes('4 need human review'));
            expect(byId('diagnosis').textContent.startsWith('1 of 4'));
            expect(byId('findings').textContent.includes('Budget 6 · LIMIT_EXCEEDED'));
            expect(byId('reasons').textContent.includes('3 × No third opinion left'));
            let captured;
            window.Blob=class {constructor(parts){captured=JSON.parse(parts[0])}};
            URL.createObjectURL=()=> 'blob:test';
            HTMLAnchorElement.prototype.click=()=>{};
            document.querySelector('#findings article:last-child button').click();
            expect(captured.index===7 && captured.budget===3 && captured.expected===null);
            expect(captured.votes.length===3 && captured.votes[0].length===8);
            expect(!JSON.stringify(captured).includes('Cost only'));
            byId('downloadTrace').click();
            expect(captured.resourceSpans[0].scopeSpans[0].spans.length===9);
            byId('budget').value=8;
            byId('budget').dispatchEvent(new Event('input'));
            expect(byId('load').textContent.includes('3 need human review'));
            expect(byId('routes').rows.length===8);
            expect(byId('diagnosis').textContent.startsWith('0 of 3'));
            expect(byId('changes').rows.length===3);
            expect(byId('comparison').textContent.includes('4 → 3'));
            byId('pin').click();
            expect(byId('changes').rows.length===0);
            byId('snapshot').click();
            expect(captured.rows.length===8 && captured.budget===8);
            byId('budget').value=3;
            byId('budget').dispatchEvent(new Event('input'));
            expect(byId('comparison').className==='warn');
            expect(byId('comparison').textContent.includes('3 → 4'));
            (async()=>{
            const loadFile = data => byId('prior').onchange({target:{files:[
              {size:100,text:async()=>JSON.stringify(data)}
            ]}});
            await loadFile({});
            expect(byId('changes').rows.length===0);
            expect(byId('comparison').textContent.includes('Invalid'));
            await loadFile(captured);
            expect(byId('changes').rows.length===3);
            byId('second').selectedIndex=2;
            byId('second').dispatchEvent(new Event('change'));
            expect(byId('routes').rows.length===0);
            expect(byId('findings').childElementCount===0);
            expect(byId('snapshot').disabled && byId('changes').rows.length===0);
            expect(byId('downloadTrace').disabled && currentTrace===null);
            expect(byId('load').textContent.includes('three different'));
            document.body.dataset.passed='yes';
            })();
            </script>
            """
            page.write_text(page.read_text().replace("</html>", checks + "</html>"))
            dom = subprocess.check_output([
                "google-chrome", "--headless", "--disable-gpu",
                f"--user-data-dir={temp}/profile", "--dump-dom", page.as_uri()
            ], text=True, timeout=30)
            self.assertIn('data-passed="yes"', dom)
