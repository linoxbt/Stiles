// Package spec is the minimal harness contract used by the Phase 0 spikes.
package spec

// Harness is a fresh, throwaway instance of an engine under test.
type Harness interface {
	Apply(op string, n int64) error
	Check() error // the invariant(s); nil means they hold
	Total() int64
}

// Factory builds a fresh Harness. It must be a top-level func in a /p/ package.
type Factory func() Harness
