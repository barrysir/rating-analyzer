ChartDb

 * Takes a `ChartId` and returns chart information

Calculator

 * All calculators take score info and a `ChartId`.
   * Within score info they take an `extra` parameter which is any extra information you want to store in the score. 


Changes vs. difference

 * Changes are smaller and easier to create by hand
   * O(N) to seek to a change
   * Difficult to go backwards, easiest is to start fresh and O(N)
   * A change can act as a difference, by specifying all values again, even the ones that don't change
 * Differences are larger but easier to use programatically
   * O(1) to jump to any change
   * To switch to another change B, requires going to the original then switching to B
     * Switching directly from A to B isn't correct
       * say A has change but B doesn't
       * if we apply difference directly, then A value is still there when it should be B's value (which is the original value)

Maybe I should have the text file as changes, but parse it into differences at runtime