from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
from collections import defaultdict, deque

# --- Pydantic Models ---

class Node(BaseModel):
    id: str
    type: str
    position: dict
    data: dict


class Edge(BaseModel):
    source: str
    target: str
    sourceHandle: Optional[str] = None
    targetHandle: Optional[str] = None


class Pipeline(BaseModel):
    nodes: List[Node]
    edges: List[Edge]


class PipelineResponse(BaseModel):
    num_nodes: int
    num_edges: int
    is_dag: bool


# --- DAG Detection (Kahn's Algorithm, O(V+E)) ---

def is_dag(nodes: List[Node], edges: List[Edge]) -> bool:
    """
    Determines whether the pipeline graph is a Directed Acyclic Graph
    using Kahn's topological sort algorithm.

    Handles edge cases:
      - Nodes referenced in edges but missing from the nodes list
      - Disconnected components
      - Empty graphs (trivially a DAG)
    """
    # Collect all node IDs from the nodes list
    node_ids: set[str] = {node.id for node in nodes}

    # Also include any node IDs that appear only in edges
    for edge in edges:
        node_ids.add(edge.source)
        node_ids.add(edge.target)

    total_nodes = len(node_ids)

    if total_nodes == 0:
        return True

    # Build adjacency list and in-degree map
    adjacency: dict[str, list[str]] = defaultdict(list)
    in_degree: dict[str, int] = {nid: 0 for nid in node_ids}

    for edge in edges:
        adjacency[edge.source].append(edge.target)
        in_degree[edge.target] += 1

    # Seed the BFS queue with all zero in-degree nodes
    queue: deque[str] = deque(
        nid for nid, deg in in_degree.items() if deg == 0
    )

    visited_count = 0

    while queue:
        current = queue.popleft()
        visited_count += 1

        for neighbor in adjacency[current]:
            in_degree[neighbor] -= 1
            if in_degree[neighbor] == 0:
                queue.append(neighbor)

    # If every node was visited, there are no cycles → it's a DAG
    return visited_count == total_nodes


# --- FastAPI App ---

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"Ping": "Pong"}


@app.post("/pipelines/parse")
def parse_pipeline(pipeline: Pipeline) -> PipelineResponse:
    return PipelineResponse(
        num_nodes=len(pipeline.nodes),
        num_edges=len(pipeline.edges),
        is_dag=is_dag(pipeline.nodes, pipeline.edges),
    )
