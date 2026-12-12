package main

import tp "gno.land/r/stilesdev/tavernpoints/v2"

// A page number past the end, however large, falls back to the first page.
func main() {
	out := tp.Render("page/9223372036854775807")
	println(len(out) > 0)
}

// Output:
// true
