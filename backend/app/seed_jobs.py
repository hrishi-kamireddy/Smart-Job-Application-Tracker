from .database import SessionLocal
from .models.job import Job

db = SessionLocal()

jobs = [
    Job(
        title="Software Engineer",
        company="Google",
        description="Design, develop, test, deploy, maintain and improve software. Work with Python, Java, C++, and other languages. Build scalable distributed systems.",
        location="Mountain View, CA",
        apply_url="https://www.google.com/about/careers/applications/",
        application_type="external_link"
    ),
    Job(
        title="Frontend Developer",
        company="Meta",
        description="Build beautiful UIs with React, JavaScript, TypeScript. Work on products used by billions. Strong CSS and responsive design skills required.",
        location="Menlo Park, CA",
        apply_url="https://www.metacareers.com/jobs/",
        application_type="external_link"
    ),
    Job(
        title="Backend Engineer",
        company="Amazon",
        description="Build scalable backend services using AWS, Python, and Java. Design APIs and microservices. Work with large-scale distributed systems.",
        location="Seattle, WA",
        apply_url="https://www.amazon.jobs/en/jobs/",
        application_type="external_link"
    ),
    Job(
        title="Full Stack Developer",
        company="Microsoft",
        description="Develop full-stack web applications using React, Node.js, and Azure. Work on cloud-based solutions. Experience with C# and .NET is a plus.",
        location="Redmond, WA",
        apply_url="https://careers.microsoft.com/",
        application_type="external_link"
    ),
    Job(
        title="Data Engineer",
        company="Netflix",
        description="Build data pipelines and analytics platforms. Work with big data technologies like Spark, Kafka, and Airflow. Python and SQL expertise required.",
        location="Los Gatos, CA",
        apply_url="https://jobs.netflix.com/",
        application_type="external_link"
    ),

    # Electrical Engineering Positions
    Job(
        title="Electrical Engineer",
        company="Tesla",
        description="Design and develop electrical systems for electric vehicles and energy products. Work with power electronics, battery systems, and charging infrastructure. Circuit design and embedded systems experience required.",
        location="Fremont, CA",
        apply_url="https://www.tesla.com/careers",
        application_type="external_link"
    ),
    Job(
        title="Hardware Engineer",
        company="Apple",
        description="Design next-generation consumer electronics. Work on circuit design, signal integrity, and hardware validation. Experience with PCB design and testing required.",
        location="Cupertino, CA",
        apply_url="https://jobs.apple.com/",
        application_type="external_link"
    ),
    Job(
        title="Power Systems Engineer",
        company="SpaceX",
        description="Design and analyze electrical power systems for spacecraft and launch vehicles. Work with high-voltage systems, power distribution, and battery technologies.",
        location="Hawthorne, CA",
        apply_url="https://www.spacex.com/careers/",
        application_type="external_link"
    ),

    # Mechanical Engineering Positions
    Job(
        title="Mechanical Engineer",
        company="Boeing",
        description="Design aircraft structures and mechanical systems. Work with CAD software, structural analysis, and materials engineering. BSME required with aerospace experience preferred.",
        location="Seattle, WA",
        apply_url="https://jobs.boeing.com/",
        application_type="external_link"
    ),
    Job(
        title="Manufacturing Engineer",
        company="Ford",
        description="Optimize manufacturing processes for vehicle production. Work with robotics, automation, and lean manufacturing principles. Mechanical engineering degree required.",
        location="Dearborn, MI",
        apply_url="https://corporate.ford.com/careers.html",
        application_type="external_link"
    ),

    # Software/Tech (Continued)
    Job(
        title="Python Developer",
        company="Dropbox",
        description="Build backend services and APIs using Python. Work on file synchronization and storage systems. Strong understanding of distributed systems.",
        location="Remote",
        apply_url="https://www.dropbox.com/jobs",
        application_type="external_link"
    ),
    Job(
        title="DevOps Engineer",
        company="Shopify",
        description="Manage cloud infrastructure and CI/CD pipelines. Experience with Kubernetes, Docker, and AWS. Automate deployment processes.",
        location="Ottawa, Canada",
        apply_url="https://www.shopify.com/careers",
        application_type="external_link"
    ),
    Job(
        title="Mobile Developer (iOS)",
        company="Airbnb",
        description="Build iOS applications using Swift. Create delightful user experiences. Work on features used by millions of travelers worldwide.",
        location="San Francisco, CA",
        apply_url="https://careers.airbnb.com/",
        application_type="external_link"
    ),
    Job(
        title="Machine Learning Engineer",
        company="OpenAI",
        description="Develop and deploy machine learning models. Work with PyTorch, TensorFlow, and large-scale ML infrastructure. PhD preferred but not required.",
        location="San Francisco, CA",
        apply_url="https://openai.com/careers/",
        application_type="external_link"
    ),
    Job(
        title="Software Engineer - Remote",
        company="GitLab",
        description="Work on GitLab's DevOps platform. Ruby on Rails, Vue.js experience required. Fully remote company with async communication.",
        location="Remote (Worldwide)",
        apply_url="https://about.gitlab.com/jobs/",
        application_type="external_link"
    ),
    Job(
        title="Frontend Engineer",
        company="Figma",
        description="Build collaborative design tools. Work with React, TypeScript, and WebGL. Help designers create amazing products.",
        location="San Francisco, CA / Remote",
        apply_url="https://www.figma.com/careers/",
        application_type="external_link"
    ),
    Job(
        title="Backend Engineer",
        company="Notion",
        description="Build the future of productivity tools. Work with TypeScript, Node.js, and PostgreSQL. Create scalable real-time collaboration features.",
        location="San Francisco, CA / Remote",
        apply_url="https://www.notion.so/careers",
        application_type="external_link"
    ),
    Job(
        title="Junior Software Developer",
        company="Atlassian",
        description="Entry-level position working on Jira, Confluence, or Trello. Learn from experienced engineers. Java, JavaScript, or Python experience.",
        location="Austin, TX",
        apply_url="https://www.atlassian.com/company/careers",
        application_type="external_link"
    ),
    Job(
        title="Associate Software Engineer",
        company="Salesforce",
        description="Join our engineering team working on CRM solutions. Recent graduates welcome. Training provided. Java, JavaScript, or Python.",
        location="San Francisco, CA",
        apply_url="https://www.salesforce.com/company/careers/",
        application_type="external_link"
    ),
    Job(
        title="Backend Developer",
        company="Discord",
        description="Build real-time communication infrastructure. Work with Python, Elixir, and Rust. Help millions of users connect daily.",
        location="San Francisco, CA / Remote",
        apply_url="https://discord.com/jobs",
        application_type="external_link"
    ),
]

db.add_all(jobs)
db.commit()
db.close()
