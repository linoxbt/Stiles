// Package stiles is a cut-down Stiles realm for the Phase 0 spikes.
package stiles

import (
	"errors"
	"strconv"
	"strings"

	"gno.land/p/stilesspike/spec"
)

const invariantsPerStep = 5 // A4 measures 5 invariant checks per step

type entry struct {
	factory spec.Factory
	ledger  func(from, limit int) []int64
}

var (
	realms = map[string]*entry{}
	runs   []string
)

// Register stores the caller realm's factory and ledger getter (A1, A3, A5).
func Register(cur realm, f spec.Factory, ledger func(from, limit int) []int64) {
	caller := cur.Previous()
	if caller.IsUser() {
		panic("ERR_NOT_REALM")
	}
	path := caller.PkgPath()
	if _, ok := realms[path]; ok {
		panic("ERR_DUPLICATE")
	}
	if f == nil || ledger == nil {
		panic("ERR_NIL_ARG")
	}
	realms[path] = &entry{factory: f, ledger: ledger}
}

// Run executes a scenario in a fresh sandbox inside the transaction and stores the trace.
func Run(cur realm, path, text string) string {
	tr := execute(mustGet(path), text)
	runs = append(runs, tr)
	return tr
}

// Simulate is the same execution with no writes (A2: called through qeval).
func Simulate(path, text string) string { return execute(mustGet(path), text) }

// Audit reads the target's ledger through its registered getter (A5).
func Audit(path string, from, limit int) string {
	vals := mustGet(path).ledger(from, limit)
	out := "ledger:"
	for _, v := range vals {
		out += " " + strconv.FormatInt(v, 10)
	}
	return out
}

func RunCount() int { return len(runs) }

func LastRun() string {
	if len(runs) == 0 {
		return ""
	}
	return runs[len(runs)-1]
}

func mustGet(path string) *entry {
	e, ok := realms[path]
	if !ok {
		panic("ERR_UNKNOWN_REALM")
	}
	return e
}

func execute(e *entry, text string) string {
	h := e.factory() // fresh, never attached to Stiles state
	out := ""
	for i, step := range strings.Split(text, ";") {
		f := strings.Fields(step)
		if len(f) == 0 {
			continue
		}
		var n int64
		if len(f) > 1 {
			n, _ = strconv.ParseInt(f[1], 10, 64)
		}
		res := "ok"
		if err := safeApply(h, f[0], n); err != nil {
			res = "rejected(" + err.Error() + ")"
		}
		inv := "hold"
		for k := 0; k < invariantsPerStep; k++ {
			if err := safeCheck(h); err != nil {
				inv = "FAIL(" + err.Error() + ")"
			}
		}
		out += strconv.Itoa(i+1) + " " + f[0] + " " + res + " " + inv + "\n"
	}
	return out + "total=" + strconv.FormatInt(h.Total(), 10)
}

func safeApply(h spec.Harness, op string, n int64) (err error) {
	defer func() {
		if x := recover(); x != nil {
			err = errors.New("PANIC: " + panicText(x))
		}
	}()
	return h.Apply(op, n)
}

func safeCheck(h spec.Harness) (err error) {
	defer func() {
		if x := recover(); x != nil {
			err = errors.New("PANIC: " + panicText(x))
		}
	}()
	return h.Check()
}

func panicText(x any) string {
	switch v := x.(type) {
	case string:
		return v
	case error:
		return v.Error()
	}
	return "non-string panic"
}
