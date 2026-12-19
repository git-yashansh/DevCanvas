"""Train the local DevCanvas module recommender. Requires Python 3 and NumPy."""
import json
import os
import random
import re
from pathlib import Path

os.environ["OPENBLAS_NUM_THREADS"] = "1"
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "apps/web/src/features/design-ml/weights.json"
# Original synthetic examples. Combinations are sampled independently of order.
SEEDS = {
    "commerce": "e-commerce|ecommerce|online shop|shopping carts|order processing|product catalog|products and orders|marketplace|retail store|shop|shopping cart|checkout|sell goods|online shopping|customer orders|product listings|categories and products",
    "inventory": "inventory|warehouse management|track stock|stock levels|stock adjustments|warehouses|inventory control|stock tracking|stock movements|sku counts|warehouse supplies|products in stock|restock supplies",
    "billing": "payments|payment processing|subscriptions|recurring billing|billing|invoices|subscriptions and invoices|accept payments|stripe|refunds|paid plans|charge customers|subscription based|invoice generation|payment gateway",
    "booking": "appointments|reserve seats|booking|ticket booking|reservations|schedule appointments|book a room|hotel bookings|appointment scheduling|time slots|seat reservation|reserve a table|book tickets|calendar scheduling",
    "messaging": "chat|real time chat|messaging|direct messages|instant messages|chat rooms|group chats|messages|messenger|conversations|team chat|send a message|private messaging|live chat",
    "media": "upload files|video uploads|photos|file sharing|media storage|videos|documents|file uploads|image hosting|store images|audio streaming|video streaming|upload photos|file storage|video processing|audio tracks|image uploads",
    "publishing": "social media|blog|news feed|posts|publish articles|followers|social network|blogging|post comments|content moderation|social feed|authors and posts|news articles|blogs|community forum|comments and likes|social posts",
    "learning": "online courses|lessons|course enrollments|learning management|student progress|courses|education|online learning|lms|students attend classes|course tracking|classroom|learning platform|enroll in a course|school classes",
    "projects": "project management|tasks|projects and tasks|kanban|issue tracker|task tracking|sprint planning|todo list|task assignments|project boards|bug tracking|tickets and issues|task manager|assign tasks|project collaboration",
    "teams": "multi tenant|workspaces|organizations|team members|roles|rbac|tenant isolation|teams|organization membership|workspace|multi tenancy|role based access|permissions|company accounts|saas tenants|member roles",
    "notifications": "notifications|push alerts|email reminders|sms alerts|push notification|send reminders|email notifications|notify users|reminders|alerts|email updates|notify customers|transactional emails",
    "analytics": "analytics|metrics dashboard|track events|event ingestion|reporting|dashboards|data analytics pipeline|usage reports|statistics|streaming events|business intelligence|aggregate metrics|analytics dashboard|event tracking",
}
NEGATIVE = ["a simple website", "create an app", "users login and register", "build an API",
            "a weather forecast", "calculator", "database schema", "a personal portfolio",
            "mobile application", "startup platform", "design a backend", "a tool for developers"]
# Handwritten probes never used to optimize weights. Small, in-domain check only.
CHECKS = [
    ("A bookstore with shopping carts, stock tracking and payments", "commerce inventory billing"),
    ("Doctors schedule appointments with email reminders", "booking notifications"),
    ("Organize project boards and assign tasks to teams", "projects teams"),
    ("An online learning portal with lessons and video uploads", "learning media"),
    ("A social network supporting direct messages and photos", "publishing messaging media"),
    ("Subscription based SaaS for organizations", "billing teams"),
    ("Track events in dashboards for product usage", "analytics"),
    ("Customers reserve seats and receive sms alerts", "booking notifications"),
    ("Retail inventory and warehouse stock levels", "inventory"),
    ("Shared workspaces with group chats and file sharing", "teams messaging media"),
    ("Manage a blog with authors", "publishing"),
    ("Issue tracker with notifications", "projects notifications"),
    ("Ecommerce orders and refunds", "commerce billing"),
    ("A personal recipe book", ""),
    ("Build a calculator for mobile", ""),
    ("Design a chess game", ""),
    ("Students enroll in courses and read lessons", "learning"),
    ("Organize team members by roles", "teams"),
    ("Marketplace with customer orders and analytics", "commerce analytics"),
    ("A backend for real time chat", "messaging"),
]

def tokens(text):
    return set(re.findall("[a-z0-9]+", text.lower()))

def train():
    rng = random.Random(41)
    gen = np.random.default_rng(41)
    labels = list(SEEDS)
    phrases = [s.split("|") for s in SEEDS.values()]
    vocab = sorted(tokens(" ".join([*SEEDS.values(), *NEGATIVE])) - set("a an the for with in and to of on real time app build design platform system online management based users customers".split()))
    word_ids = {w:i for i,w in enumerate(vocab)}

    def encode(text):
        x = np.zeros(len(vocab), dtype=np.float32)
        for w in tokens(text):
            if w in word_ids:
                x[word_ids[w]] = 1
        return x

    examples = [(encode(s), [i]) for i, choices in enumerate(phrases) for s in choices]
    for _ in range(3900):
        classes = rng.sample(range(len(labels)), rng.choice([0, 1, 1, 2, 2, 3, 4]))
        text = rng.choice(NEGATIVE) + " with " + " and ".join(rng.choice(phrases[i]) for i in classes)
        examples.append((encode(text), classes))
    X = np.stack([x for x,_ in examples])
    Y = np.zeros((len(X),len(labels)), dtype=np.float32)
    for i,(_,classes) in enumerate(examples):
        Y[i,classes] = 1
    def weights(n,m):
        return gen.normal(0, (2/n)**.5, size=(n,m)).astype(np.float32)
    w,b,v,c = weights(len(vocab),48),np.zeros(48,np.float32),weights(48,len(labels)),np.zeros(len(labels),np.float32)
    params = [w,b,v,c]
    moments = [[np.zeros_like(p),np.zeros_like(p)] for p in params]
    step = 0
    def forward(x):
        h = np.maximum(0,x@w+b)
        return h, 1/(1+np.exp(-np.clip(h@v+c,-40,40)))
    for _ in range(55):
        for batch in np.array_split(gen.permutation(len(X)),32):
            x = X[batch]
            h,prob = forward(x)
            dz = (prob-Y[batch])/len(batch)
            dh = (dz@v.T)*(h>0)
            step += 1
            for p,(m,s),g in zip(params,moments,[x.T@dh,dh.sum(0),h.T@dz,dz.sum(0)]):
                m[:] = .9*m+.1*g
                s[:] = .999*s+.001*g*g
                p -= .006*(m/(1-.9**step))/(np.sqrt(s/(1-.999**step))+1e-8)
    exported = {k:np.round(a.astype(float),5).tolist() for k,a in zip(["w","b","v","c"],params)}
    OUTPUT.parent.mkdir(parents=True,exist_ok=True)
    OUTPUT.write_text(json.dumps(dict(version=1,labels=labels,vocab=vocab,threshold=.5,**exported),separators=(",",":")),encoding="utf8")
    exact = 0
    for text,truth in CHECKS:
        scores = forward(encode(text))[1]
        found = {label for label,p in zip(labels,scores) if p >= .5}
        if found == set(truth.split()):
            exact += 1
        else:
            print("Mismatch:",text,"=>",sorted(found),"expected",truth)
    print(f"{len(X)} synthetic training rows, {len(vocab)} inputs, 48 hidden units, {len(labels)} outputs. Exact matches: {exact}/{len(CHECKS)}")

if __name__ == "__main__":
    train()
