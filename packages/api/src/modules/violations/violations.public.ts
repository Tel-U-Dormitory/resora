// Server-only read operations for other modules. Callers enforce their own authorization.
export {
	readViolationAggregate,
	type ViolationAggregateInput,
} from "./violations-oversight";
