// Videos and hands-on activities for every lesson, keyed by lesson id (each module in js/skills.js lists its lessons).
// Kept apart from js/skills.js so lesson media can change without touching skill content or the knowledge checks.
//
// watch:     lesson videos (the first one is the main lesson). Short videos first, per Guo, Kim & Rubin (2014).
// watchFor:  2 questions to hold in mind while watching (pre-questions focus attention; Brame, 2016).
// tryIt:     a 10-20 minute hands-on activity done right after the video (active learning; Freeman et al., 2014).
// practice:  a worked-example video and a practice task that prepares students for Level 2 (Practice).
//
// Every YouTube id below was checked on 2026-12-13: the video exists, is public and allows embedding.
// To swap a video, change the id (the part after watch?v= in a YouTube link) and the title, channel and length.
(function () {
  const V = (yt, title, by, len) => ({ yt, title, by, len });

  window.MEDIA = {
    // ======================= EXCEL =======================
    E1: {
      watch: [V("LgXzzu68j7M", "Excel Tutorial for Beginners", "Kevin Stratvert", "16:17"),
              V("q6ZwZlWeS8c", "Excel file types: CSV vs XLSX vs XLSM", "Eamonn Cottrell", "4:24")],
      watchFor: ["Where do the ribbon, Name Box and formula bar sit, and what does each one tell you?", "What do you lose when you save a workbook as .csv?"],
      tryIt: { title: "Set up a traceable lab workbook", mins: 15, steps: [
        "Make a new workbook with three sheets named Raw, Analysis and Notes.",
        "On Raw, type 10 rows of a fake temperature log: Time (s) and Temp (°C). Freeze the header row.",
        "Save it as .xlsx, then use Save As to make a .csv copy. Reopen the .csv and write in Notes what changed.",
      ] },
      practice: { title: "Open a real data-logger file", task: "Download any public CSV (for example a NOAA weather station export), open it in Excel, save an .xlsx working copy, and write two sentences in a Notes sheet on where the file came from and what each column means." },
    },
    E2: {
      watch: [V("FRu48zy-Djk", "Excel Cell Reference: Absolute, Relative or Mixed?", "Leila Gharani", "7:46")],
      watchFor: ["Before copying, how can you predict which part of a reference will shift?", "Why does a multiplication table need $A2 and B$1 rather than A2 and B1?"],
      tryIt: { title: "Unit conversion table with one constants cell", mins: 15, steps: [
        "Put 0.3048 (m per ft) in B1 and label it. In A3:A12 list lengths from 10 to 100 ft.",
        "In B3 write =A3*$B$1 and fill down. Change B1 to 12 (in per ft) and watch the whole column update.",
        "Build a 5×5 table of pipe areas: diameters down column A, lengths across row 2, one formula with mixed references filled across and down.",
      ] },
      practice: { yt: V("iDg9s7BJ2m4", "Excel: Relative and Absolute Cell References", "GCFLearnFree", "5:25"), title: "Predict, then check", task: "Write five formulas on paper with different $ patterns. Predict what each becomes when copied one cell down and one cell right, then test in Excel. Aim for 5 of 5 before you try the Level 2 quiz." },
    },
    E3: {
      watch: [V("XVEYU5iOuv0", "Excel Formula Tips: PEMDAS", "Professor Greer", "4:51")],
      watchFor: ["Which operator does Excel apply before exponentiation that a calculator might not?", "Where would you add parentheses to make your intent obvious to the next reader?"],
      tryIt: { title: "Catch the precedence bug", mins: 10, steps: [
        "Enter Q = 0.05 m³/s in B1 and d = 0.2 m in B2.",
        "Type the flow velocity three ways: =B1/PI()*B2^2/4, =B1/(PI()*B2^2/4) and =B1/PI()/B2^2*4. Which two agree?",
        "Try =-2^2 and =0-2^2. Write one sentence explaining the difference.",
      ] },
      practice: { yt: V("dzwDTEej8MU", "Order of Operations with Parentheses and Exponents", "Math with Mr. J", "6:42"), title: "Engineering formulas in cells", task: "Enter Bernoulli's equation, the ideal gas law solved for T, and kinetic energy ½mv² as Excel formulas. Check each one against a hand calculation." },
    },
    E4: {
      watch: [V("0_w0LVBQ_t4", "Autosum, Average, Max, Min, Count & Autofill", "The Organic Chemistry Tutor", "6:47")],
      watchFor: ["What is the difference between COUNT and COUNTA?", "When would AVERAGE give a misleading answer for sensor data?"],
      tryIt: { title: "Daily summary of a power log", mins: 15, steps: [
        "Generate 24 hourly power readings with =RANDBETWEEN(80,140) and paste them as values.",
        "Compute the daily total, mean, min, max and number of readings with built-in functions.",
        "Use COUNTIF to count hours above 120 kW and AVERAGEIF for the mean of those hours.",
      ] },
      practice: { yt: V("S0T3PHlhesY", "12 Excel Functions Made Easy (SUM, SUMIF, COUNT, COUNTIF…)", "Excel Junction", "16:45"), title: "Summary table for a week", task: "Extend the log to 7 days (one column per day). Build a summary table with SUM, AVERAGE, MIN, MAX and COUNTIF for each day using one formula filled across." },
    },
    E5: {
      watch: [V("KkTaQ5OjAGc", "Excel IF Formula: Simple to Advanced", "Leila Gharani", "15:23")],
      watchFor: ["How does AND inside IF differ from a nested IF?", "When is IFS easier to read than nested IFs?"],
      tryIt: { title: "Pass/fail for a tensile test", mins: 15, steps: [
        "List 10 specimens with yield strength (MPa) and elongation (%).",
        "Mark each PASS if yield ≥ 250 AND elongation ≥ 20, otherwise FAIL.",
        "Add a grade column with IFS: Premium (≥ 300 MPa), Standard (≥ 250), Reject (below).",
      ] },
      practice: { yt: V("qskZIqBOeMQ", "Nested IF, AND, OR Functions", "The Organic Chemistry Tutor", "20:30"), title: "Safety-factor classifier", task: "Given load and capacity columns, compute the safety factor and classify each beam as Unsafe (< 1), Marginal (1 to 1.5) or OK (> 1.5). Test the exact boundary values 1 and 1.5." },
    },
    E6: {
      watch: [V("O28-xL5YGkE", "Excel Sorting and Filtering Data", "The Organic Chemistry Tutor", "13:29")],
      watchFor: ["Why should you convert data to a Table before sorting?", "How do you sort by two keys at once?"],
      tryIt: { title: "Sort a materials list", mins: 10, steps: [
        "Enter 12 materials with Density, Cost per kg and Category (metal, polymer, ceramic). Press Ctrl+T.",
        "Sort by Category, then by Density from low to high.",
        "Filter to metals under $5/kg. Add a Total row that averages Density for the visible rows.",
      ] },
      practice: { title: "Structured references", task: "Add a calculated column =[@Density]*[@Volume] to your Table and explain in one sentence why it fills down by itself. Then filter to answer: which polymer is lightest?" },
    },
    E7: {
      watch: [V("kLROcLFzH8o", "Making Scatter Plots and Trendlines in Excel", "BurkeyAcademy", "12:03")],
      watchFor: ["Why is a scatter chart right for x-y lab data and a line chart often wrong?", "What does R² tell you, and what does it not tell you?"],
      tryIt: { title: "Spring constant from a lab table", mins: 15, steps: [
        "Enter 8 points of force (N) against extension (m) for a spring, with a little scatter.",
        "Make a scatter chart, label both axes with quantity and units, and add a linear trendline with its equation and R².",
        "Read the spring constant k from the slope. Is the intercept close to zero? Should it be?",
      ] },
      practice: { yt: V("JoLpTefCIzk", "Adding the Trendline, Equation and R² in Excel", "Steven Bradburn", "3:15"), title: "Pick the right model", task: "Plot the cooling of a cup of coffee (temperature against time). Try linear, exponential and polynomial trendlines, and justify which one fits the physics, not just the highest R²." },
    },
    E8: {
      watch: [V("wbDfPIpTf4E", "Matrix Math (MMULT, MINVERSE) in Microsoft Excel", "APMonitor.com", "6:59")],
      watchFor: ["How do you know the size of the result before you multiply?", "Why does MINVERSE fail for some matrices?"],
      tryIt: { title: "Solve a 3-loop circuit", mins: 15, steps: [
        "Write the mesh equations for a 3-loop resistor circuit as A·i = V (use any resistor values).",
        "Enter A (3×3) and V (3×1). Compute i with =MMULT(MINVERSE(A), V) and let it spill.",
        "Check by computing MMULT(A, i) and comparing with V.",
      ] },
      practice: { title: "Truss forces", task: "Set up a simple 3-member truss as a 3×3 system and solve for the member forces in Excel. Then change one load and confirm the answer updates." },
    },
    E9: {
      watch: [V("0aeZX1l4JT4", "How to use Microsoft Power Query", "Kevin Stratvert", "16:35")],
      watchFor: ["Where does Power Query record each cleaning step?", "What happens when you click Refresh after a new file arrives?"],
      tryIt: { title: "Clean a messy sensor export", mins: 20, steps: [
        "Make a CSV with a title line above the header, a blank row, and a Temp column that mixes numbers and the text 'ERR'.",
        "Import it with Data > From Text/CSV > Transform Data. Remove the top row, promote headers and set Temp to Decimal Number.",
        "Replace errors with null, load to a Table, then add a row to the CSV and Refresh.",
      ] },
      practice: { yt: V("Obs7NaBhic4", "Master Data Cleaning with Power Query in Excel", "MyOnlineTrainingHub", "9:26"), title: "Combine a folder of files", task: "Put three monthly CSV logs in one folder and use Get Data > From Folder to combine them into one Table with a Month column." },
    },
    E10: {
      watch: [V("dvbLrwD2SpA", "Pivot Table Excel: Step-by-Step Tutorial", "Kevin Stratvert", "8:36")],
      watchFor: ["Which field goes in Rows and which goes in Values for 'total cost by category'?", "How do you switch Sum to Average or Count?"],
      tryIt: { title: "Project cost summary", mins: 15, steps: [
        "Enter 20 purchase lines: Date, Subsystem (Frame, Motor, Controls), Vendor and Cost. Make it a Table.",
        "Insert a PivotTable with total Cost by Subsystem, then add Vendor as columns.",
        "Change the summary to Count to see how many orders each vendor filled.",
      ] },
      practice: { yt: V("F9WgF1K_K2g", "Pivot Tables Explained in 3 Minutes", "Excel Campus", "3:13"), title: "Answer three questions", task: "With your pivot, answer: which subsystem cost most, which vendor had the largest average order, and which month had the highest spend (group Dates by month)." },
    },
    E11: {
      watch: [V("txK0C6SkaMg", "XLOOKUP in Excel: Explained in 3 Minutes", "Excel Campus", "3:33")],
      watchFor: ["Why does VLOOKUP break when someone inserts a column?", "What does XLOOKUP return when no match is found, and how do you change that?"],
      tryIt: { title: "Material property lookup", mins: 15, steps: [
        "Make a property table: Material, Density, Young's modulus, Yield strength.",
        "On another sheet, type a material name and pull its three properties with XLOOKUP.",
        "Give XLOOKUP a 'not found' message and test it with a misspelled name.",
      ] },
      practice: { yt: V("y5H6Yi3V4cw", "How to Use XLOOKUP: Step-by-Step for Beginners", "Kevin Stratvert", "8:18"), title: "Two-way lookup", task: "Build a pipe-friction table (rows = pipe material, columns = diameter). Use INDEX with two MATCH calls to return the factor for any material and diameter." },
    },
    E12: {
      watch: [V("OhnkuBVTcg8", "Excel Goal Seek Explained in Simple Steps", "Leila Gharani", "5:55")],
      watchFor: ["What three things does Goal Seek ask for?", "Why is Goal Seek a root finder in disguise?"],
      tryIt: { title: "Size a beam with Goal Seek", mins: 15, steps: [
        "Compute the max bending stress σ = M·c/I for a rectangular beam whose height h is in one cell.",
        "Use Goal Seek to find the height that makes σ equal 150 MPa.",
        "Change the starting guess and see whether you get the same answer.",
      ] },
      practice: { yt: V("4VuO1lO6USo", "Excel What-If Analysis Data Table", "Leila Gharani", "8:42"), title: "Two-variable Data Table", task: "Build a Data Table of beam stress for 5 heights against 5 loads. Use conditional formatting to shade the safe region." },
    },
    E13: {
      watch: [V("dRm5MEoA3OI", "Excel Solver: Solve What Goal Seek Can't", "Leila Gharani", "9:57")],
      watchFor: ["What are the objective, the decision variables and the constraints in the example?", "When do you pick Simplex LP rather than GRG Nonlinear?"],
      tryIt: { title: "Cheapest can", mins: 20, steps: [
        "A can must hold 355 mL. Put radius r and height h in two cells and compute volume and surface area.",
        "Use Solver to minimize surface area subject to volume = 355 cm³.",
        "Compare the optimal h/r ratio with a real soda can. Why might they differ?",
      ] },
      practice: { yt: V("rbZww2eCzo4", "Maximize Profit by Optimizing Production Using Excel Solver", "Mark Zabel", "10:51"), title: "Production mix", task: "A shop makes two brackets with limited machine hours and steel. Set up the linear program, solve it with Simplex LP, and read the Answer report to find the binding constraint." },
    },

    // ======================= DATA SCIENCE =======================
    D1: {
      watch: [V("RBSUwFGa6Fk", "What is Data Science?", "IBM Technology", "7:51"),
              V("LeEj3S4Okao", "What is the Data Science Lifecycle?", "Microsoft Developer", "3:13")],
      watchFor: ["Which lifecycle stage takes the most time in real projects?", "Where does an engineer's domain knowledge matter most?"],
      tryIt: { title: "Map a project to the lifecycle", mins: 10, steps: [
        "Pick an engineering question you care about (for example: does campus parking fill earlier on rainy days?).",
        "Write one line for each lifecycle stage: question, collect, clean, explore, model, communicate.",
        "Circle the stage you think would be hardest and say why.",
      ] },
      practice: { title: "Decompose a problem", task: "Use decomposition and abstraction to break the question above into at least four smaller questions that data could answer." },
    },
    D18: {
      watch: [V("Gn97hpEkTiM", "Measurement and Significant Figures", "Professor Dave Explains", "3:39")],
      watchFor: ["How many significant figures does a sum keep compared with a product?", "What is the difference between precision and accuracy?"],
      tryIt: { title: "Measure it three times", mins: 15, steps: [
        "Measure the width of your desk three times with a ruler or phone app. Record each value with units.",
        "Report the mean and a ± uncertainty (half the range is fine for now).",
        "Compute the desk area and round it to justified precision.",
      ] },
      practice: { yt: V("xJBta_HWTRc", "Experimental Uncertainty", "EngineerItProgram", "6:39"), title: "Type A or Type B?", task: "For a thermocouple reading, list one Type A (statistical) and one Type B (spec sheet) source of uncertainty and combine them in quadrature." },
    },
    D3: {
      watch: [V("hZxnzfnt5v8", "Types of Data: Nominal, Ordinal, Interval/Ratio", "Dr Nic's Maths and Stats", "6:20")],
      watchFor: ["Is a part number numeric data? Why or why not?", "Which summary statistics make sense for ordinal data?"],
      tryIt: { title: "Type every column", mins: 10, steps: [
        "Open any dataset with 6 or more columns (or make one: ID, date, material, rating 1-5, length, passed?).",
        "Label each column as numeric (continuous or discrete), categorical (nominal or ordinal), date/time or logical.",
        "Find one value stored with the wrong type (a number stored as text, for example) and fix it.",
      ] },
      practice: { yt: V("cj3h3Fb10QY", "What is JSON? (Explained in 5 minutes)", "Hostinger Academy", "5:44"), title: "Same data, three formats", task: "Write the same three records as a CSV, an Excel table and a JSON array. Note what each format keeps and loses (types, formatting, nesting)." },
    },
    D2: {
      watch: [V("WpX2F2BS3Qc", "What is Data Cleaning?", "Alex The Analyst", "7:04")],
      watchFor: ["Why should you never overwrite the raw data?", "What rule would you state before calling a point an outlier?"],
      tryIt: { title: "Clean a sensor log", mins: 20, steps: [
        "Take 30 temperature readings and add 2 blanks, 1 duplicate row and 1 obvious spike (999).",
        "Find each problem with COUNTBLANK, Remove Duplicates and a 1.5×IQR rule.",
        "Write a cleaning log: what you changed, why, and how many rows remain.",
      ] },
      practice: { yt: V("Vs6wGCKS5Q0", "How to do Data Cleaning in MATLAB", "MATLAB", "5:29"), title: "Same cleaning, other tool", task: "Repeat the cleaning in MATLAB with rmmissing and isoutlier. Do both tools flag the same points?" },
    },
    D4: {
      watch: [V("hEWY6kkBdpo", "Charts Are Like Pasta: Data Visualization Part 1", "CrashCourse", "10:22")],
      watchFor: ["What question is each chart type built to answer?", "How can a truncated axis mislead?"],
      tryIt: { title: "Fix a bad chart", mins: 15, steps: [
        "Find a chart in a news article or ad that you think is misleading or hard to read.",
        "List three problems (axis, chart type, labels, color, clutter).",
        "Redraw it in Excel or MATLAB with a clear title, labeled axes with units, and the right chart type.",
      ] },
      practice: { yt: V("o7F-tbBl_hA", "How To Choose The Right Graph", "UNDATABLE", "5:03"), title: "Match chart to question", task: "For one dataset, make the best chart for four questions: trend over time, comparison between groups, distribution, and relationship between two variables." },
    },
    D5: {
      watch: [V("XkY2DOUCWMU", "Matrix multiplication as composition", "3Blue1Brown", "10:04")],
      watchFor: ["Why is AB usually not equal to BA?", "What must match for a product of two matrices to exist?"],
      tryIt: { title: "Multiply by hand, check by computer", mins: 15, steps: [
        "Multiply a 2×3 matrix by a 3×2 matrix by hand using row × column.",
        "Check your answer with MMULT in Excel or A*B in MATLAB.",
        "Try B*A. What size is it, and why?",
      ] },
      practice: { yt: V("2spTnAiQg4M", "How To Multiply Matrices: Quick and Easy", "The Organic Chemistry Tutor", "10:48"), title: "Write a system as Ax = b", task: "Turn a mixing problem (two tanks with different salt concentrations) into a 2×2 system Ax = b and solve it." },
    },
    D6: {
      watch: [V("mm5z4KXiAAY", "Introduction to Flowcharts and Conditional Statements", "Spartan Professor", "6:06")],
      watchFor: ["Which flowchart shape means a decision?", "How does a loop show up in a flowchart?"],
      tryIt: { title: "Flowchart a thermostat", mins: 15, steps: [
        "Draw a flowchart for a thermostat: read temperature, compare with setpoint, heat or cool or wait, repeat.",
        "Use the standard symbols (oval, parallelogram, rectangle, diamond).",
        "Trace it by hand for three temperatures: below, at and above the setpoint.",
      ] },
      practice: { yt: V("vBtGO9pXfrQ", "Flowchart tutorial", "Lucid Software", "11:22"), title: "Flowchart a design check", task: "Flowchart a beam check that loops over 5 beams, computes the safety factor, and counts how many fail." },
    },
    D19: {
      watch: [V("YslfY4W-NAg", "Keeping research data organized", "UGent Open Science", "5:43")],
      watchFor: ["What folders should every analysis project have?", "Why is a dated, descriptive file name better than final_v2.xlsx?"],
      tryIt: { title: "Set up a project folder", mins: 10, steps: [
        "Create folders raw, processed, scripts and results for this course.",
        "Rename three of your files using a pattern like 2026-09-14_tensile-test_raw.csv.",
        "Write a short README that says what is in each folder.",
      ] },
      practice: { yt: V("pjnSE99-cz0", "Naming Files and Directories the Right Way", "Skill Foundry", "7:27"), title: "Rerun from scratch", task: "Delete your results folder and regenerate every figure from the raw data with your script. If anything needed a hand edit, write it down and automate it." },
    },
    D7: {
      watch: [V("qfckDdsEIq8", "What is Pseudocode? How to Write a Pseudocode Algorithm", "Learn with Whiteboard", "4:39")],
      watchFor: ["Why write pseudocode before code?", "How is an IF/ELSE written in pseudocode?"],
      tryIt: { title: "Pseudocode to Excel and MATLAB", mins: 15, steps: [
        "Write pseudocode that grades a pressure reading as LOW (< 30 psi), OK (30 to 35) or HIGH (> 35).",
        "Translate it into one Excel IFS formula.",
        "Translate it into a MATLAB if/elseif/else block and test 29, 30, 35 and 36.",
      ] },
      practice: { yt: V("9U6lsT8f-hI", "If Else Statements in Pseudocode", "Access 2 Learn", "2:49"), title: "Edge cases", task: "Write pseudocode for a vending-machine change calculator and list five test inputs, including the edge cases." },
    },
    D17: {
      watch: [V("mzQFGOvH-mk", "Bisection Method (Numerical Methods for Engineers)", "Jeffrey Chasnov", "9:20")],
      watchFor: ["Why must f(a) and f(b) have opposite signs?", "How many steps does bisection need to gain one decimal digit?"],
      tryIt: { title: "Bisection by spreadsheet", mins: 20, steps: [
        "Find the root of f(x) = x³ − 2x − 5 between 2 and 3.",
        "In Excel, build columns a, b, mid, f(mid) and copy the bisection row down 15 times.",
        "Compare your answer with Goal Seek.",
      ] },
      practice: { yt: V("qBAMl94gMjc", "Numerical Root Finding: Bisection, Fixed Point and Newton-Raphson", "Infinium", "10:53"), title: "Design question as f(x) = 0", task: "Recast 'what pipe diameter gives a velocity of 2 m/s?' as f(d) = 0 and solve it two ways: Goal Seek and fzero." },
    },
    D8: {
      watch: [V("SzZ6GpcfoQY", "Mean, Variance and Standard Deviation, Clearly Explained", "StatQuest", "14:22")],
      watchFor: ["Why divide by n − 1 for a sample?", "When is the median a better center than the mean?"],
      tryIt: { title: "Describe a batch of bolts", mins: 15, steps: [
        "Enter 20 bolt lengths near 50 mm, including one long outlier.",
        "Compute mean, median, STDEV.S, VAR.S and the IQR.",
        "Remove the outlier. Which statistics moved the most?",
      ] },
      practice: { yt: V("R4yfNi_8Kqw", "Measures of Spread: Crash Course Statistics #4", "CrashCourse", "11:47"), title: "Same stats in MATLAB", task: "Repeat the bolt analysis in MATLAB with mean, median, std, var and iqr, and check the numbers match Excel." },
    },
    D9: {
      watch: [V("qBigTkBLU6g", "Histograms, Clearly Explained", "StatQuest", "3:42"),
              V("fHLhBnmwUM0", "Boxplots are Awesome", "StatQuest", "2:33")],
      watchFor: ["How does bin width change what a histogram shows?", "What do the box, whiskers and dots in a box plot mean?"],
      tryIt: { title: "Shape of real data", mins: 15, steps: [
        "Generate 200 normal values (=NORM.INV(RAND(),50,5)) and 200 skewed values (=-10*LN(RAND())).",
        "Make a histogram of each with 3 different bin widths.",
        "Make side-by-side box plots and describe each shape in one sentence.",
      ] },
      practice: { yt: V("s_w3EJ2Jzw0", "Comparing dot plots, histograms, and box plots", "Khan Academy", "5:25"), title: "Compare two machines", task: "Given part diameters from two machines, use box plots to decide which machine is more consistent and which is better centered on target." },
    },
    D10: {
      watch: [V("ibINrxJLvlM", "Intro to Conditional Probability", "Dr. Trefor Bazett", "6:14")],
      watchFor: ["What does the vertical bar in P(A|B) mean?", "How can you test whether two events are independent?"],
      tryIt: { title: "Defects by shift", mins: 15, steps: [
        "Build a 2×2 table: day or night shift against defective or OK, with made-up counts that add to 500.",
        "Compute P(defective), P(defective | night) and P(night | defective).",
        "Are shift and defects independent? Show the test.",
      ] },
      practice: { yt: V("_IgyaD7vOOA", "Conditional Probabilities, Clearly Explained", "StatQuest", "10:56"), title: "Bayes by table", task: "A sensor alarms 95% of the time when there is a leak and 3% when there is not; leaks happen 1% of the time. Find P(leak | alarm) with a table of 10,000 cases." },
    },
    D11: {
      watch: [V("WR0nMTr6uOo", "The Binomial Distribution: Crash Course Statistics #15", "CrashCourse", "14:15")],
      watchFor: ["What four conditions make a binomial setting?", "What are the mean and variance of a binomial?"],
      tryIt: { title: "Defective chips", mins: 15, steps: [
        "A line makes chips that are 2% defective. You test 50.",
        "Use BINOM.DIST to find P(0 defective), P(exactly 2) and P(more than 3).",
        "Plot the full distribution for 0 to 8 defects as a column chart.",
      ] },
      practice: { yt: V("3PWKQiLK41M", "Binomial Probability, Mean and Standard Deviation", "The Organic Chemistry Tutor", "20:27"), title: "Simulate it", task: "Simulate 1,000 batches of 50 chips in Excel or MATLAB and compare your simulated histogram with BINOM.DIST." },
    },
    D12: {
      watch: [V("vP06aMoz4v8", "Sensitivity and Specificity", "StatQuest", "11:47")],
      watchFor: ["Which cell of the confusion table is a missed defect?", "Why can a test with 99% specificity still give mostly false alarms?"],
      tryIt: { title: "Inspection camera", mins: 15, steps: [
        "An inspection camera checks 1,000 welds; 50 are truly bad. It flags 45 of the bad ones and 30 good ones.",
        "Build the 2×2 table and compute sensitivity, specificity, PPV and NPV.",
        "Recompute PPV if only 10 welds were bad. What changed and why?",
      ] },
      practice: { yt: V("FnJ3L-63Cf8", "Sensitivity and specificity, explained in 3 minutes", "Global Health with Greg Martin", "3:07"), title: "Tune the threshold", task: "Given sensor scores for good and bad parts, try three alarm thresholds and show the trade-off between sensitivity and specificity." },
    },
    D13: {
      watch: [V("Q-TtIPF0fCU", "Regression and R-Squared", "Simple Learning Pro", "6:32")],
      watchFor: ["What does least squares minimize?", "What pattern in a residual plot means the model is wrong?"],
      tryIt: { title: "Fit a calibration curve", mins: 20, steps: [
        "Enter 10 readings of sensor voltage against known temperature.",
        "Fit a line with SLOPE, INTERCEPT and RSQ (or LINEST).",
        "Plot the residuals. Is a straight line good enough?",
      ] },
      practice: { yt: V("bMccdk8EdGo", "R-squared, Clearly Explained", "StatQuest", "11:01"), title: "Do not extrapolate", task: "Use your fit to predict at a temperature 3 times beyond your data range, then explain in two sentences why that prediction is risky." },
    },
    D14: {
      watch: [V("YAlJCEDH2uY", "The Central Limit Theorem, Clearly Explained", "StatQuest", "7:35")],
      watchFor: ["Does the CLT need the original data to be normal?", "How does sample size change the width of a confidence interval?"],
      tryIt: { title: "See the CLT happen", mins: 15, steps: [
        "Generate 1,000 rows of 5 skewed values each (=-LN(RAND())).",
        "Average each row, then make histograms of the raw values and of the row means.",
        "Repeat with 30 values per row. What happens to the shape and the spread?",
      ] },
      practice: { yt: V("zeJD6dqJ5lo", "But what is the Central Limit Theorem?", "3Blue1Brown", "31:15"), title: "Build a 95% interval", task: "From 25 measurements of a resistor's resistance, build a 95% confidence interval for the mean and write one correct sentence that interprets it." },
    },
    D15: {
      watch: [V("vemZtEM63GY", "p-values: What they are and how to interpret them", "StatQuest", "11:21")],
      watchFor: ["What exactly is a p-value the probability of?", "Why is p < 0.05 not proof that an effect is important?"],
      tryIt: { title: "Is the new supplier different?", mins: 20, steps: [
        "Enter tensile strengths for 10 parts from supplier A and 10 from supplier B.",
        "State H0 and H1, then run T.TEST in Excel (two-tailed, unequal variance).",
        "Write a conclusion that reports the p-value, the difference in means and its practical meaning.",
      ] },
      practice: { yt: V("tdj-hoivzHQ", "P-Values, Null and Alternative Hypothesis in 3 Minutes", "3-Minute Data Science", "4:12"), title: "Chi-square on defects", task: "Test whether defect counts differ across three shifts with a chi-square test, and say which ASA principle on p-values applies to your conclusion." },
    },
    D16: {
      watch: [V("AeOkVbOVrCM", "Writing a Lab Report: Results", "Rachael Kriete", "11:31")],
      watchFor: ["What should a figure caption say besides what is plotted?", "Where do uncertainty and limitations belong?"],
      tryIt: { title: "Caption that states the finding", mins: 10, steps: [
        "Take one chart you made earlier in the course.",
        "Write a caption whose first sentence states the finding (for example 'Stress rises linearly with load up to 8 kN').",
        "Add a table of the key numbers with units and consistent decimal places.",
      ] },
      practice: { yt: V("HMkllhBI91Y", "Plots, Outliers, and Justin Timberlake: Data Visualization Part 2", "CrashCourse", "11:36"), title: "One-page results memo", task: "Write a one-page memo with one figure, one table and three sentences on uncertainty and limitations. Swap with a classmate and check each other's captions." },
    },
    CAP: {
      watch: [V("QiqZliDXCCg", "Exploratory Data Analysis", "IBM Technology", "5:02"),
              V("XS4xibSOdmM", "Analyzing and Visualizing Data with MATLAB", "MATLAB", "3:26")],
      watchFor: ["What questions do you ask a dataset before you model it?", "Which steps of the lifecycle does the video skip?"],
      tryIt: { title: "Pick your dataset and question", mins: 20, steps: [
        "Choose a public engineering dataset (NOAA weather, NREL solar, DOT traffic, or data from your own lab).",
        "Write one question the data can answer and the figure you expect to make.",
        "List the cleaning steps you think you will need.",
      ] },
      practice: { title: "Run the full workflow", task: "Import, clean, describe, visualize and model your dataset, then write a 2-page technical memo. Use the D16 caption rules." },
    },

    // ======================= MATLAB =======================
    M1: {
      watch: [V("tNcSpyCa6bc", "Introduction to MATLAB and Live Scripting", "DoctorBear", "13:27"),
              V("pR5O-9Jjbpw", "What Is the MATLAB Live Editor?", "MATLAB", "2:23")],
      watchFor: ["What is the difference between the Command Window and a script?", "What can a Live Script show that a plain script cannot?"],
      tryIt: { title: "First Live Script", mins: 15, steps: [
        "Open MATLAB Online or desktop MATLAB and create a Live Script.",
        "Add a heading, a text line, and code that computes the area of a 0.2 m diameter pipe.",
        "Run it, then use doc pi and help sqrt to look something up.",
      ] },
      practice: { title: "MATLAB Onramp, first modules", task: "Complete the first three modules of MATLAB Onramp (free, self-paced) and keep the completion screenshot." },
    },
    M2: {
      watch: [V("1CS40NifIuM", "MATLAB Variables for Absolute Beginners", "Mr. STEM EDU TV", "8:02"),
              V("sTTC-ACS_IU", "MATLAB Data Types for Beginners", "Engineering with Dr. Kelsey Joy", "2:15")],
      watchFor: ["Which variable names are legal in MATLAB?", "How are \"text\" and 'text' different?"],
      tryIt: { title: "Ideal gas in MATLAB", mins: 15, steps: [
        "Define P, V, n and R as variables with comments for units.",
        "Compute T = P*V/(n*R) and print it with fprintf and units.",
        "Use class() on a number, a string, a char array and a logical (5 > 3).",
      ] },
      practice: { title: "Precedence check", task: "Predict, then run: -2^2, 2^-1, 1/2*3, 1/(2*3) and 3 > 2 > 1. Explain any surprise in one line each." },
    },
    M3: {
      watch: [V("uZxeRXGZQOw", "MATLAB linspace Function Explained", "Spartan Professor", "5:24")],
      watchFor: ["When do you pick start:step:stop and when linspace?", "Why use logspace for frequency sweeps?"],
      tryIt: { title: "Time and frequency vectors", mins: 10, steps: [
        "Make t from 0 to 2 s in steps of 0.01 with the colon operator. How many points?",
        "Make the same range with exactly 201 points using linspace.",
        "Make 50 frequencies from 1 Hz to 10 kHz with logspace.",
      ] },
      practice: { yt: V("NxiIVxa9u5c", "Scalars, Vectors, and Matrices: What's the Difference?", "Spartan Professor", "18:34"), title: "Vector arithmetic", task: "Compute the position of a falling object y = y0 − ½gt² for your t vector and find the first time y drops below 0." },
    },
    M4: {
      watch: [V("mn8EDdu2MMo", "Array Indexing: Indexing Matrices by Position", "Spartan Professor", "5:30")],
      watchFor: ["What does end mean inside an index?", "How does logical indexing pick out elements?"],
      tryIt: { title: "Slice a data matrix", mins: 15, steps: [
        "Make a 6×4 matrix of test data with randi.",
        "Pull out row 3, column 2, the last row, and the 2×2 block in the top right.",
        "Use logical indexing to set every value above 80 to NaN.",
      ] },
      practice: { yt: V("TLgdDZ7EBZU", "Indexing Columns and Rows", "MATLAB", "3:46"), title: "Reshape a log", task: "A sensor gives 24 readings in one long vector. Reshape it into a 6×4 matrix (6 readings per hour for 4 hours) and find the max of each hour." },
    },
    M5: {
      watch: [V("KcnbJBmATM0", "Element by Element (Array) Operations: What, Why, and How", "Spartan Professor", "16:40")],
      watchFor: ["Why does x*x fail for a row vector but x.*x works?", "What does A\\b compute?"],
      tryIt: { title: "Power in a circuit", mins: 15, steps: [
        "Make vectors V and R for 5 resistors. Compute current I = V./R and power P = V.^2./R.",
        "Try V^2 without the dot and read the error message.",
        "Solve a 3×3 circuit with A\\b and compare with the Excel MMULT/MINVERSE answer.",
      ] },
      practice: { yt: V("N6BiFp2vANk", "Element-wise vs. Matrix Multiplication in MATLAB", "THE MATLAB MENTOR", "6:47"), title: "Debug the dots", task: "You are given five lines of MATLAB with missing or extra dots. Fix each one and explain the dimension rule it breaks." },
    },
    M6: {
      watch: [V("F2__CSOMdjw", "Conditional Statements: if, else, and elseif", "Spartan Professor", "12:52")],
      watchFor: ["What is the difference between & and &&?", "When is switch clearer than if/elseif?"],
      tryIt: { title: "Pressure checker", mins: 15, steps: [
        "Write an if/elseif/else that prints LOW, OK or HIGH for a tire pressure.",
        "Add a check that the input is a positive number first.",
        "Rewrite the material choice (steel, aluminum, titanium) with switch.",
      ] },
      practice: { title: "Pseudocode to MATLAB", task: "Convert your D7 pseudocode into a MATLAB script and test every branch, including the boundary values." },
    },
    M7: {
      watch: [V("ZcSiHndFQnc", "Introduction to for Loops: The Basics", "Spartan Professor", "7:17"),
              V("trYB-sS6Yik", "Introduction to while Loops: The Basics", "Spartan Professor", "7:34")],
      watchFor: ["When do you know the number of iterations in advance?", "Why preallocate an array before a loop?"],
      tryIt: { title: "Tank draining", mins: 20, steps: [
        "Use a for loop to compute water height in a draining tank every second for 60 s (h = h − k·sqrt(h)·dt).",
        "Preallocate the height vector with zeros.",
        "Rewrite it with a while loop that stops when h < 0.01 m.",
      ] },
      practice: { yt: V("15Qj8UhiCN8", "For Loops, While Loops, If/Else Statements", "Joseph Delgadillo", "15:43"), title: "Loop or vectorize?", task: "Compute the sum of 1/k² for k = 1 to 10,000 with a loop and with vector operations. Time both with tic/toc." },
    },
    M8: {
      watch: [V("KSet3yHIqfI", "What Are Functions in MATLAB?", "MATLAB", "2:48"),
              V("W1J_It5pbbg", "Creating User-Defined Functions in MATLAB", "Spartan Professor", "17:00")],
      watchFor: ["Why can't a function see variables in your workspace?", "Where does the help text go?"],
      tryIt: { title: "Write beamStress.m", mins: 20, steps: [
        "Write function sigma = beamStress(M, b, h) that returns the max bending stress of a rectangular beam.",
        "Add help text with inputs, outputs and units.",
        "Test it against a hand calculation and with vector inputs for h.",
      ] },
      practice: { title: "Population growth function", task: "Write a function that returns population after t years for a growth rate r, and plot three growth rates on one figure." },
    },
    M9: {
      watch: [V("RaN3pZlSfTQ", "Basics of using the Symbolic Toolbox", "Matthew Rhudy", "6:08")],
      watchFor: ["What does syms do?", "How do you turn a symbolic answer into a number?"],
      tryIt: { title: "Projectile with symbols", mins: 15, steps: [
        "Declare syms t v0 theta g and write y(t) for a projectile.",
        "Use solve to find the flight time and diff to find the time of max height.",
        "Substitute numbers with subs and convert with double.",
      ] },
      practice: { yt: V("62qOc_mX7BU", "MATLAB Symbolic Toolbox: Beginner's Guide", "Laplace Academy", "5:32"), title: "Check calculus homework", task: "Use int and diff to check two problems from a calculus or physics assignment." },
    },
    M10: {
      watch: [V("UxhFhgIA5f4", "Step-by-Step Guide to Creating 2D Plots in MATLAB", "Spartan Professor", "6:05")],
      watchFor: ["What does hold on do?", "Which four labels should every engineering plot have?"],
      tryIt: { title: "Plot a damped oscillation", mins: 15, steps: [
        "Plot y = e^(−0.5t)·cos(4t) for t from 0 to 10 s.",
        "Add the envelope ±e^(−0.5t) as dashed lines with hold on.",
        "Add xlabel, ylabel with units, a title, a legend and grid on.",
      ] },
      practice: { yt: V("MchF066Ssd0", "MATLAB Plot Formatting: Line Styles, Colors, Markers, Legends", "Spartan Professor", "10:49"), title: "Data plus model", task: "Plot measured points as markers and a fitted curve as a line on the same axes, with a legend that says which is which." },
    },
    M11: {
      watch: [V("O-xbfZx_v1o", "How to Make Subplots in MATLAB using Tiledlayout", "MATLAB", "3:38")],
      watchFor: ["How is tiledlayout different from subplot?", "What does meshgrid build?"],
      tryIt: { title: "Plate temperature map", mins: 20, steps: [
        "Make x and y from 0 to 1 m and build a grid with meshgrid.",
        "Compute T = 100·sin(πx)·sin(πy) and show it with surf and with contourf in two tiles.",
        "Export the figure with exportgraphics as a PNG at 300 dpi.",
      ] },
      practice: { yt: V("lIPnDWJDoPM", "MATLAB meshgrid, surf, and mesh 3D plotting", "Painless Programming", "6:23"), title: "Report-ready figure", task: "Make a 2×2 tiled figure of one dataset (time series, histogram, scatter, box plot) with shared formatting, ready to paste into a report." },
    },
    M12: {
      watch: [V("lyaIDHyOlFc", "Importing Your Data (Data Science Tutorial in MATLAB, Part 1)", "MATLAB", "6:11")],
      watchFor: ["When do you use readtable instead of readmatrix?", "How does MATLAB show a missing value after import?"],
      tryIt: { title: "Import, compute, export", mins: 15, steps: [
        "Save a small CSV from Excel with a header row and one blank cell.",
        "Read it with readmatrix and with readtable. Compare what you get.",
        "Add a computed column and save the result with writetable.",
      ] },
      practice: { yt: V("qbBMqDQ4hjg", "Data Extraction with readtable() and Table Indexing for CSV Files", "THE MATLAB MENTOR", "8:35"), title: "Round trip", task: "Clean the data you imported, write it back to Excel, and confirm it opens correctly." },
    },
    M13: {
      watch: [V("kyJzP4qphnQ", "Tables in MATLAB: Everything You Need to Know", "Phil Parisi", "10:44")],
      watchFor: ["How do you get one column of a table by name?", "How do you keep only the rows that meet a condition?"],
      tryIt: { title: "Query a test log", mins: 15, steps: [
        "Make a table with Specimen, Material, Load and Passed columns.",
        "Get T.Load, then the rows where Material is \"steel\".",
        "Use groupsummary to get the mean load by material.",
      ] },
      practice: { yt: V("ais_Oj6Fx-E", "Preprocessing Data (Data Science Tutorial in MATLAB, Part 2)", "MATLAB", "15:11"), title: "Pivot in MATLAB", task: "Recreate your Excel pivot table result (E10) with groupsummary and check that the totals match." },
    },
    M14: {
      watch: [V("V_C6luIhvjg", "How to Fit a Linear Regression Model in MATLAB", "MATLAB", "5:28")],
      watchFor: ["Where in the fitlm output are the slope and its p-value?", "What does the adjusted R² account for?"],
      tryIt: { title: "Supplier comparison in MATLAB", mins: 20, steps: [
        "Load the supplier A and B strengths from D15.",
        "Run ttest2 and compare the p-value with Excel's T.TEST.",
        "Fit fitlm on your calibration data from D13 and read the coefficient table.",
      ] },
      practice: { yt: V("WizuZhN8B60", "What Is Curve Fitting?", "MATLAB", "8:49"), title: "Goodness of fit", task: "Use chi2gof to test whether your bolt lengths (D8) look normal, and plot a histogram with the fitted normal curve." },
    },
    M15: {
      watch: [V("pOyPDqPaUq4", "Polyfit and Polyval Command in MATLAB", "LearnChemicalEng", "5:12")],
      watchFor: ["What does the n in polyfit(x, y, n) control?", "How can a high-order fit go wrong between and beyond the data?"],
      tryIt: { title: "Pump curve fit", mins: 15, steps: [
        "Enter 8 points of pump head against flow rate.",
        "Fit polynomials of order 1, 2 and 5 with polyfit and evaluate on a fine grid with polyval.",
        "Plot all three with the data. Which order matches the physics?",
      ] },
      practice: { yt: V("LP0YrsMGMAM", "Polynomial Curve Fitting in MATLAB", "Hanshaw Virtual University", "8:49"), title: "Hold out a point", task: "Leave one point out, fit orders 1 to 4, and predict the missing point. Which order predicts best?" },
    },
    M16: {
      watch: [V("cGsKjuuL08M", "MATLAB fzero Command", "purdueMET", "8:54")],
      watchFor: ["Why give fzero a bracket instead of one guess?", "How do you write an anonymous function?"],
      tryIt: { title: "Friction factor with fzero", mins: 20, steps: [
        "Write the Colebrook equation as an anonymous function f(fr) = 0 for a given Re and roughness.",
        "Solve it with fzero using a bracket [0.008 0.1].",
        "Use fminsearch to find the can dimensions from E13 and compare with Solver.",
      ] },
      practice: { yt: V("vaCQGg_Y3kM", "Anonymous Functions, fzero, and fsolve", "doctor-professor-brett", "19:34"), title: "Three tools, one root", task: "Solve the same root problem with bisection (D17), Goal Seek (E12) and fzero, and compare the answers and effort." },
    },
    M17: {
      watch: [V("nTRNrvJmixw", "Solving ODEs using MATLAB's ode45", "CPPMechEngTutorials", "7:15")],
      watchFor: ["What does ode45 need: the function, the time span and what else?", "How does Euler's method approximate a derivative?"],
      tryIt: { title: "Cooling coffee three ways", mins: 20, steps: [
        "Model dT/dt = −k(T − 20) with T(0) = 90 °C and k = 0.05 per minute.",
        "Solve it with Euler's method in a loop and with ode45.",
        "Plot both against the exact solution and compare errors for two step sizes.",
      ] },
      practice: { yt: V("rqvrItnnuhY", "Trapezoidal Rule of Numerical Integration in MATLAB", "mechtutor com", "9:40"), title: "Energy from a power log", task: "Use trapz on a day of power readings to find the energy in kWh, then check it against a simple sum times the time step." },
    },
  };

  // Research behind the design of each skill page, shown in the References dialog.
  window.PEDAGOGY = [
    { cite: "Brame, C. J. (2016). Effective educational videos: Principles and guidelines for maximizing student learning from video content. CBE—Life Sciences Education, 15(4), es6.", url: "https://doi.org/10.1187/cbe.16-03-0125", use: "Short videos, guiding questions before watching, and an activity right after." },
    { cite: "Guo, P. J., Kim, J., & Rubin, R. (2014). How video production affects student engagement: An empirical study of MOOC videos. Proceedings of the First ACM Conference on Learning @ Scale, 41-50.", url: "https://doi.org/10.1145/2556325.2566239", use: "Main lesson videos are kept short where a good one exists; video length is shown up front." },
    { cite: "Freeman, S., et al. (2014). Active learning increases student performance in science, engineering, and mathematics. PNAS, 111(23), 8410-8415.", url: "https://doi.org/10.1073/pnas.1319030111", use: "Every skill has a hands-on Try it activity with an engineering example." },
    { cite: "Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T. (2013). Improving students' learning with effective learning techniques. Psychological Science in the Public Interest, 14(1), 4-58.", url: "https://doi.org/10.1177/1529100612453266", use: "Practice testing and spaced practice: retakeable checks and review reminders." },
    { cite: "Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning: Taking memory tests improves long-term retention. Psychological Science, 17(3), 249-255.", url: "https://doi.org/10.1111/j.1467-9280.2006.01693.x", use: "Knowledge checks are used for learning, not only grading, so retakes are unlimited." },
    { cite: "Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). Distributed practice in verbal recall tasks: A review and quantitative synthesis. Psychological Bulletin, 132(3), 354-380.", url: "https://doi.org/10.1037/0033-2909.132.3.354", use: "Skills learned more than a week ago are flagged for a quick review." },
    { cite: "Sailer, M., & Homner, L. (2020). The gamification of learning: A meta-analysis. Educational Psychology Review, 32, 77-112.", url: "https://doi.org/10.1007/s10648-019-09498-w", use: "Game elements (levels, progress, unlocks) tied to real learning goals rather than points alone." },
    { cite: "Ryan, R. M., & Deci, E. L. (2000). Self-determination theory and the facilitation of intrinsic motivation, social development, and well-being. American Psychologist, 55(1), 68-78.", url: "https://doi.org/10.1037/0003-066X.55.1.68", use: "Choice of path (autonomy), visible levels (competence) and engineering context (relevance)." },
  ];
})();
