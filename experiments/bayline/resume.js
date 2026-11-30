const resumeScroll = `<div class="scroll-text" tabindex="0" role="region" aria-label="Résumé document">
<article class="parchment">
<p class="document-kind">Curriculum vitae</p>
<h2 id="panel-title">Apoorva <em>Karnik</em></h2>
<p class="cv-intro">Platform architect and technical manager with 12+ years of experience in high-performance CPU modeling, pre- and post-silicon performance evaluation, and hardware–software co-optimization for CPU and GPU workloads.</p>
<nav class="profile-links" aria-label="Résumé links"><a href="assets/Apoorva-Karnik-CV.pdf" download="Apoorva-Karnik-CV.pdf">Download PDF</a><a href="https://github.com/Apoorva87">GitHub</a></nav>
<h3>Work experience</h3>
<section class="cv-role"><h4>Platform Architect (Engineering Manager) · CPU Workloads</h4><p class="role-meta">Platform Architecture, Apple, Cupertino<br>Jan 2024 – Present</p><ul>
<li>Managed an engineering team focused on end-to-end performance characterization of CPU/GPU workloads, driving HW-SW co-design and systemic optimizations</li>
<li>Partnered with cross-functional teams to resolve low-level system bottlenecks and refine control loops for optimal performance and efficiency</li>
<li>Characterized real-world workloads, including GenAI (MLX, PyTorch, llama.cpp), CAD applications, and industry benchmarks (SPEC, GeekBench), using HW/SW profiling to surface latency, throughput, scaling, and memory-system “glass-jaw” limitations, and drove software, algorithmic, or architectural changes</li>
<li>Developed a novel trace-driven simulation framework to accurately model multi-processing workloads and evaluate their performance on future SoC generations</li>
</ul></section>
<section class="cv-role"><h4>Engineering Manager · Performance Verification</h4><p class="role-meta">Silicon Engineering Group, Apple, Cupertino<br>July 2019 – Jan 2024</p><ul>
<li>Led pre- and post-silicon performance validation for CPU, memory subsystem &amp; multi-core performance across the entire range of Apple SoCs</li>
<li>Owned performance verification for Apple’s Matrix Compute Engine (AMX) and developed directed performance tests (GEMM and GEMV kernels of different size and types) to ensure HW met performance targets</li>
<li>Influenced the architecture of Performance Monitoring Unit (PMU) and ‘always-on’ control loop counters, defining the hardware telemetry required for real-time control feedback loops</li>
<li>Partnered with RTL and modeling teams to bridge the gap between architectural intent and silicon implementation</li>
<li>Spearheaded several post-silicon tuning of hardware “widgets” and tunables, optimizing silicon to extract maximum performance and efficiency</li>
<li>Collaborated with System Software to calibrate thermal and power control loops, maximizing sustained performance across varying operating points</li>
</ul></section>
<section class="cv-role"><h4>Senior Performance Verification Engineer</h4><p class="role-meta">Silicon Engineering Group, Apple, Cupertino<br>Sept 2016 – July 2019</p><ul>
<li>Created a lightweight kernel to run single/multi-core performance tests (C/Assembly) on bare metal</li>
<li>Worked on C/C++ based performance model for last level caches, matrix-engine and several other features</li>
<li>Drove significant changes to ARM atomics implementation for Apple CPUs and created multi-processor assembly tests to evaluate performance of several ARM synchronization primitives including atomics and exclusive instructions</li>
<li>Helped root cause performance issues seen in iOS, Application software and suggest workarounds</li>
<li>Contributed to developing a software tuning guide for application developers</li>
</ul></section>
<section class="cv-role"><h4>CPU Performance Verification Engineer</h4><p class="role-meta">Silicon Engineering Group, Apple, Cupertino<br>Aug 2014 – Sept 2016</p><ul>
<li>Worked on a C/C++ based performance model for state-of-the-art CPU, specially focusing on CPU back-end (Load store unit, Prefetchers, Caches and interface to memory subsystem)</li>
<li>Modeled CPU features related to memory barriers, LD/ST exclusives, and atomics</li>
<li>Wrote a cycle accurate load-store dependency shadow model in C++</li>
<li>Wrote micro benchmarks in C/Assembly to analyze/evaluate the system performance and suggested improvements</li>
<li>Analyzed iOS application workloads for performance improvements and suggested improvements to design</li>
</ul></section>
<section class="cv-role"><h4>Performance Modeling Engineer</h4><p class="role-meta">Qualcomm, Raleigh<br>June 2013 – Aug 2014</p><ul>
<li>Developed a C/C++ based performance model for a complex interconnect system including core complex, memory controller, DRAM and other peripherals</li>
<li>Wrote micro benchmarks for analyzing system latency, BW and suggested improvements to design</li>
<li>Analyzed workloads in SPEC2k, SPEC2k6 to suggest improvements to the interconnect subsystem</li>
<li>Implemented various design features for QoS guarantees, LLT (low latency traffic) latency/BW improvements</li>
</ul></section>
<section class="cv-role"><h4>Functional Analyst Intern</h4><p class="role-meta">Deutsche Bank Global Technologies, Raleigh<br>June 2012 – Aug 2012</p><ul>
<li>Analyzed the flow and working of eSpear (Trade Life Cycle Monitoring System) to suggest speed improvements</li>
<li>Worked with the business team to prepare a functional requirement spec and worked on implementation</li>
</ul></section>
<h3>Education</h3>
<section class="cv-role"><h4>Master of Science in Computer Networks</h4><p>North Carolina State University, Raleigh, NC<br>2013 · 4.0/4.0</p></section>
<section class="cv-role"><h4>Bachelor of Electronics &amp; Telecommunication</h4><p>Nagpur University, India<br>2010 · 74%</p></section>
<h3>Relevant academic courses</h3>
<p>Advanced Computer Design and Technology, Computer Performance Modelling, Architecture of Parallel Computers, Operating Systems, Computer Networks, and Internet Protocols.</p>
<p>Machine Learning (Stanford through Coursera) and Operating Systems (Stanford CS).</p>
<p class="cv-contact"><a href="mailto:apoorvakarnik@gmail.com">Email Apoorva</a> · <a href="https://www.linkedin.com/in/apoorva-karnik-a1830738/">LinkedIn</a></p>
</article></div>`;
