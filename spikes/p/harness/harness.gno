// Package harness is a toy engine plus harness for the Phase 0 spikes.
package harness

import (
	"errors"

	"gno.land/p/stilesspike/spec"
)

type counter struct {
	total int64
	log   []int64
}

// New is the factory Stiles stores and calls (assumption A1).
func New() spec.Harness { return &counter{} }

func (c *counter) Apply(op string, n int64) error {
	switch op {
	case "add":
		c.total += n
		c.log = append(c.log, n)
		return nil
	case "bad": // bug on purpose: total moves without a log entry
		c.total += n
		return nil
	case "boom":
		panic("boom from harness")
	}
	return errors.New("unknown op " + op)
}

// Check holds when total == sum(log). It is O(n^2) on purpose, to cost
// about what rules.Replay will cost in the real harness (assumption A4).
func (c *counter) Check() error {
	var sum int64
	for i := range c.log {
		var prefix int64
		for j := 0; j <= i; j++ {
			prefix += c.log[j]
		}
		sum = prefix
	}
	if sum != c.total {
		return errors.New("INV-1 total != sum(log)")
	}
	return nil
}

func (c *counter) Total() int64 { return c.total }
